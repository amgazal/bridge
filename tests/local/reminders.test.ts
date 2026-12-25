import { health } from '../../src/server/health';
import { execFileSync, spawnSync } from 'node:child_process';
import { RelayClient } from '@amgazal/relay-sdk';
import handler from '../../netlify/functions/relay-reminder-webhook.mts';
import { dispatchReminderBatch } from '../../src/server/reminders/dispatcher';
import { createHash, createHmac } from 'node:crypto';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import { createPersonalState } from '../../src/state/initialState';
import { personalSnapshot } from '../../src/persistence/codec';
import { supabaseRepository } from '../../src/persistence/supabase';
import { readCode } from './mail';

const url = 'http://127.0.0.1:57321';
const publicKey = process.env.BRIDGE_LOCAL_PUBLIC_KEY!;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
const relayJobId = '00000000-0000-4000-8000-000000000102';
const accountClient = () =>
  createClient(url, publicKey, { auth: { persistSession: false, autoRefreshToken: false } });
const serviceClient = () =>
  createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });

let client: SupabaseClient;
let service: SupabaseClient;
let owner: string;
let email: string;
let instanceId: string;
let reminderId: string;
let reminderEventId: string;

async function saveReminder(input: {
  reminder_id: string | null;
  expected_revision: number | null;
  local_time: string;
  time_zone: string;
  consent: boolean;
}) {
  return client.rpc('bridge_reminder_save', {
    actor: owner,
    ...input,
    instance_id: instanceId,
    title: 'Synthetic workflow reminder',
  });
}

async function listReminders() {
  return client.rpc('bridge_reminder_list', { actor: owner });
}

beforeAll(async () => {
  client = accountClient();
  service = serviceClient();
  email = `${crypto.randomUUID()}@example.test`;
  const password = crypto.randomUUID();
  const signup = await client.auth.signUp({ email, password });
  if (signup.error) throw new Error(signup.error.code);
  const verification = await client.auth.verifyOtp({
    email,
    token: await readCode(email, 'Confirm'),
    type: 'email',
  });
  if (verification.error) throw new Error(verification.error.code);
  owner = verification.data.user!.id;

  const state = createPersonalState(owner);
  state.activeWorkflow = 'cpt';
  instanceId = state.cpt.instanceId;
  const repository = supabaseRepository(client, owner, new AbortController().signal);
  const loaded = await repository.load();
  if (!loaded.ok) throw new Error(loaded.error);
  const saved = await repository.save(personalSnapshot(state), loaded.value.revision);
  if (!saved.ok) throw new Error(saved.error);
}, 30000);

afterAll(async () => {
  if (owner) await service.auth.admin.deleteUser(owner);
});

it('creates an owned reminder with explicit consent and a versioned outbox event', async () => {
  const localTime =
    new Date(Date.now() + 10 * 60_000).toISOString().slice(0, 16).replace('T', ' ') + ':00';
  const saved = await saveReminder({
    reminder_id: null,
    expected_revision: null,
    local_time: localTime,
    time_zone: 'UTC',
    consent: true,
  });
  expect(saved.error).toBeNull();
  expect(saved.data).toMatchObject({ revision: 1, status: 'scheduled' });
  reminderId = (saved.data as { id: string }).id;

  const rows = await listReminders();
  expect(rows.error).toBeNull();
  expect(rows.data).toHaveLength(1);
  expect(rows.data?.[0]).toMatchObject({
    id: reminderId,
    title: 'Synthetic workflow reminder',
    notification_consent: true,
    status: 'scheduled',
  });

  const claims = await service.rpc('bridge_reminder_claim', {
    limit_rows: 25,
    lease_seconds: 60,
  });
  expect(claims.error).toBeNull();
  expect(claims.data).toHaveLength(1);
  const claim = claims.data![0] as {
    event_id: string;
    action: string;
    lease_token: string;
    delay_seconds: number;
  };
  expect(claim).toMatchObject({ action: 'submit', delay_seconds: expect.any(Number) });
  reminderEventId = claim.event_id;
  const submitted = await service.rpc('bridge_reminder_submission_succeeded', {
    event_id: claim.event_id,
    lease_token: claim.lease_token,
    relay_job_id: relayJobId,
  });
  expect(submitted.data).toBe('submitted');
});

it('exports only owned reminders and excludes operational fields', async () => {
  const result = await client.rpc('bridge_export', { actor: owner });
  expect(result.error).toBeNull();
  expect(result.data.reminders).toHaveLength(1);
  expect(result.data.reminders[0].id).toBe(reminderId);
  expect(Object.keys(result.data.reminders[0]).sort()).toEqual([
    'id',
    'instance_id',
    'notification_consent',
    'revision',
    'scheduled_at',
    'scheduled_local',
    'status',
    'time_zone',
    'title',
  ]);
});

it('suppresses an obsolete webhook after consent withdrawal and safely retries cancellation', async () => {
  const updatedTime =
    new Date(Date.now() + 20 * 60_000).toISOString().slice(0, 16).replace('T', ' ') + ':00';
  const updated = await saveReminder({
    reminder_id: reminderId,
    expected_revision: 1,
    local_time: updatedTime,
    time_zone: 'UTC',
    consent: false,
  });
  expect(updated.error).toBeNull();
  expect(updated.data).toMatchObject({ revision: 2, status: 'scheduled' });

  const cancelClaims = await service.rpc('bridge_reminder_claim', {
    limit_rows: 25,
    lease_seconds: 60,
  });
  expect(cancelClaims.error).toBeNull();
  expect(cancelClaims.data).toHaveLength(1);
  const cancelClaim = cancelClaims.data![0] as {
    action: string;
    event_id: string;
    lease_token: string;
  };
  expect(cancelClaim).toMatchObject({ action: 'cancel', event_id: reminderEventId });
  expect(
    (
      await service.rpc('bridge_reminder_cancel_succeeded', {
        event_id: cancelClaim.event_id,
        lease_token: cancelClaim.lease_token,
      })
    ).data,
  ).toBe('cancelled');

  const raw = Buffer.from(
    JSON.stringify({
      event_id: reminderEventId,
      event_type: 'bridge.reminder.due.v1',
      data: { contract_version: 1 },
    }),
  );
  const bodyHash = createHash('sha256').update(raw).digest('hex');
  const received = await service.rpc('bridge_process_reminder_event', {
    event_id: reminderEventId,
    event_type: 'bridge.reminder.due.v1',
    contract_version: 1,
    body_hash: bodyHash,
  });
  expect(received.data).toEqual({ outcome: 'suppressed' });
  const duplicate = await service.rpc('bridge_process_reminder_event', {
    event_id: reminderEventId,
    event_type: 'bridge.reminder.due.v1',
    contract_version: 1,
    body_hash: bodyHash,
  });
  expect(duplicate.data).toEqual({ outcome: 'duplicate' });

  const latest = await listReminders();
  expect(latest.data?.[0]).toMatchObject({
    status: 'notifications_off',
    notification_consent: false,
  });
  expect((await client.from('reminder_notifications').select()).data).toEqual([]);
});

it('rejects spoofed ownership, ambiguous daylight-saving wall times, and unsupported horizons', async () => {
  expect(
    (await client.rpc('bridge_reminder_list', { actor: crypto.randomUUID() })).error,
  ).toBeTruthy();

  // Pick upcoming US transitions so rejection cannot pass only because the date is past.
  function nextSunday(month: number, start: number) {
    const date = new Date();
    date.setUTCMonth(month, start);
    if (date.getTime() <= Date.now()) date.setUTCFullYear(date.getUTCFullYear() + 1);
    date.setUTCDate(start + ((7 - date.getUTCDay()) % 7));
    return date.toISOString().slice(0, 10);
  }
  for (const [local_time, time_zone] of [
    [nextSunday(2, 8) + ' 02:30:00', 'America/New_York'],
    [nextSunday(10, 1) + ' 01:30:00', 'America/New_York'],
    [future(), 'Invalid/Zone'],
  ]) {
    const invalid = await saveReminder({
      reminder_id: null,
      expected_revision: null,
      local_time,
      time_zone,
      consent: true,
    });
    expect(invalid.status).toBe(422);
  }

  const outsideHorizon =
    new Date(Date.now() + 366 * 24 * 60 * 60_000).toISOString().slice(0, 16).replace('T', ' ') +
    ':00';
  const invalid = await saveReminder({
    reminder_id: null,
    expected_revision: null,
    local_time: outsideHorizon,
    time_zone: 'UTC',
    consent: true,
  });
  expect(invalid.status).toBe(422);
});

function future(minutes = 60) {
  return new Date(Date.now() + minutes * 60000).toISOString().slice(0, 16);
}
async function schedule() {
  const result = await saveReminder({
    reminder_id: null,
    expected_revision: null,
    local_time: future(),
    time_zone: 'UTC',
    consent: true,
  });
  expect(result.error).toBeNull();
  return result.data.id as string;
}
async function claimOne() {
  const result = await service.rpc('bridge_reminder_claim', { limit_rows: 1, lease_seconds: 60 });
  expect(result.error).toBeNull();
  return result.data as {
    event_id: string;
    lease_token: string;
    delay_seconds: number;
    action: string;
    relay_job_id: string | null;
  }[];
}
// Advance synthetic event clocks only in the disposable runner. No test-only SQL RPCs.
function advance(
  id: string,
  table: 'reminders' | 'reminder_events',
  column: 'scheduled_at' | 'lease_until' | 'reconcile_at' | 'next_attempt_at',
) {
  if (!/^[0-9a-f-]{36}$/.test(id)) throw Error('Missing fixture');
  const target = table === 'reminders' ? 'public.reminders' : 'bridge_private.reminder_events';
  const key = table === 'reminders' ? 'id' : 'event_id';
  execFileSync(
    'docker',
    [
      'exec',
      '-i',
      'supabase_db_bridge-phase3',
      'psql',
      '-X',
      '-U',
      'postgres',
      '-d',
      'postgres',
      '-v',
      'ON_ERROR_STOP=1',
    ],
    {
      input: `update ${target} set ${column}=now()-interval '1 minute' where ${key}='${id}';`,
      stdio: ['pipe', 'pipe', 'pipe'],
    },
  );
}
it('isolates separate accounts, blocks direct mutations and keeps reminders on progress save', async () => {
  const peer = accountClient();
  const otherEmail = crypto.randomUUID() + '@example.test';
  await peer.auth.signUp({ email: otherEmail, password: crypto.randomUUID() });
  const other = await peer.auth.verifyOtp({
    email: otherEmail,
    token: await readCode(otherEmail, 'Confirm'),
    type: 'email',
  });
  const id = other.data.user!.id;
  try {
    for (const table of ['reminders', 'reminder_notifications']) {
      expect((await accountClient().from(table).select()).error).toBeTruthy();
      expect((await peer.from(table).select()).data).toEqual([]);
      expect((await client.from(table).delete().eq('owner_id', owner)).error).toBeTruthy();
    }
    expect((await peer.rpc('bridge_export', { actor: owner })).error).toBeTruthy();
    expect((await peer.rpc('bridge_export', { actor: id })).data.reminders).toEqual([]);
    expect((await peer.rpc('bridge_reminder_list', { actor: owner })).error).toBeTruthy();
    expect(
      (
        await peer.rpc('bridge_reminder_cancel', {
          actor: id,
          reminder_id: reminderId,
          expected_revision: 2,
        })
      ).error,
    ).toBeTruthy();
    expect(
      (
        await peer.rpc('bridge_reminder_save', {
          actor: id,
          instance_id: instanceId,
          title: 'Synthetic',
          local_time: future(),
          time_zone: 'UTC',
          reminder_id: null,
          expected_revision: null,
          consent: true,
        })
      ).error,
    ).toBeTruthy();
    expect((await client.rpc('bridge_reminder_claim')).error).toBeTruthy();
    expect(
      (
        await client.rpc('bridge_process_reminder_event', {
          event_id: reminderEventId,
          event_type: 'bridge.reminder.due.v1',
          body_hash: '0'.repeat(64),
          contract_version: 1,
        })
      ).error,
    ).toBeTruthy();
    const repo = supabaseRepository(client, owner, new AbortController().signal);
    const loaded = await repo.load();
    if (!loaded.ok) throw Error('missing fixture');
    loaded.value.state.profile.major = 'Synthetic update';
    expect((await repo.save(personalSnapshot(loaded.value.state), loaded.value.revision)).ok).toBe(
      true,
    );
    expect((await listReminders()).data[0].id).toBe(reminderId);
  } finally {
    await service.auth.admin.deleteUser(id);
  }
}, 20000);

it('leases one event once, recovers interruption and fences stale acknowledgments', async () => {
  const id = await schedule();
  const claims = (await Promise.all([claimOne(), claimOne()])).flat();
  expect(claims).toHaveLength(1);
  const old = claims[0];
  advance(old.event_id, 'reminder_events', 'lease_until');
  const [fresh] = await claimOne();
  expect(fresh.event_id).toBe(old.event_id);
  expect(fresh.delay_seconds).toBe(old.delay_seconds);
  const ack = (token: string) =>
    service.rpc('bridge_reminder_submission_succeeded', {
      event_id: fresh.event_id,
      lease_token: token,
      relay_job_id: crypto.randomUUID(),
    });
  expect((await ack(old.lease_token)).data).toBe('lease_lost');
  expect((await ack(fresh.lease_token)).data).toBe('submitted');
  advance(old.event_id, 'reminder_events', 'reconcile_at');
  const [poll] = await claimOne();
  expect(poll.action).toBe('reconcile');
  expect(
    (
      await service.rpc('bridge_reminder_reconciled', {
        event_id: poll.event_id,
        lease_token: poll.lease_token,
        relay_status: 'dead',
      })
    ).data,
  ).toBe('failed');
  expect((await client.from('reminders').select('id').eq('id', id)).data).toHaveLength(1);
  expect((await listReminders()).data.find((r: { id: string }) => r.id === id).status).toBe(
    'failed',
  );
});

const fixtureSecret = crypto.randomUUID();
async function deliver(id: string, extra = '', valid = true) {
  const raw =
    JSON.stringify({
      event_id: id,
      event_type: 'bridge.reminder.due.v1',
      data: { contract_version: 1 },
    }) + extra;
  const stamp = String(Math.floor(Date.now() / 1000));
  const sig = createHmac('sha256', valid ? fixtureSecret : 'invalid')
    .update(stamp + '.' + id + '.' + raw)
    .digest('hex');
  const request = new Request('https://bridge.invalid/api/relay-reminder-webhook', {
    method: 'POST',
    body: raw,
    headers: {
      'content-type': 'application/json',
      'x-relay-timestamp': stamp,
      'x-relay-event-id': id,
      'x-relay-signature': 'sha256=' + sig,
    },
  });
  return (await handler(request)).status;
}
it('signed fixtures defer early delivery, reject invalid signatures and deliver once under concurrent replay', async () => {
  process.env.BRIDGE_RELAY_WEBHOOK_SECRET = fixtureSecret;
  const id = await schedule();
  const [event] = await claimOne();
  expect(await deliver(event.event_id, '', false)).toBe(401);
  expect(await deliver(event.event_id)).toBe(503);
  advance(id, 'reminders', 'scheduled_at');
  expect(await Promise.all([deliver(event.event_id), deliver(event.event_id)])).toEqual([204, 204]);
  expect(await deliver(event.event_id, ' ')).toBe(409);
  expect(
    (await client.from('reminder_notifications').select().eq('reminder_id', id)).data,
  ).toHaveLength(1);
  expect((await listReminders()).data.find((r: { id: string }) => r.id === id).status).toBe(
    'delivered',
  );
});

it('reschedules atomically, rejects stale edits and suppresses an old signed event', async () => {
  const id = await schedule();
  const [original] = await claimOne();
  const args = {
    reminder_id: id,
    expected_revision: 1,
    local_time: future(120),
    time_zone: 'UTC',
    consent: true,
  };
  expect((await saveReminder(args)).data.revision).toBe(2);
  expect((await saveReminder(args)).status).toBe(409);
  advance(id, 'reminders', 'scheduled_at');
  expect(await deliver(original.event_id)).toBe(204);
  expect((await client.from('reminder_notifications').select().eq('reminder_id', id)).data).toEqual(
    [],
  );
  const [next] = await claimOne();
  expect(next.event_id).not.toBe(original.event_id);
  expect(
    (
      await client.rpc('bridge_reminder_cancel', {
        actor: owner,
        reminder_id: id,
        expected_revision: 2,
      })
    ).data,
  ).toBe(true);
  expect(await deliver(next.event_id)).toBe(204);
  expect((await client.from('reminder_notifications').select().eq('reminder_id', id)).data).toEqual(
    [],
  );
});

it.runIf(process.env.BRIDGE_RELAY_CI === '1')(
  'checks local database and real Relay readiness',
  async () => {
    expect(
      await health({
        SUPABASE_URL: url,
        SUPABASE_SERVICE_ROLE_KEY: serviceKey,
        BRIDGE_RELAY_WEBHOOK_SECRET: fixtureSecret,
        RELAY_URL: 'http://127.0.0.1:8080',
        RELAY_API_KEY: 'synthetic-presence-only',
      }),
    ).toBe(true);
  },
  15000,
);

function relayApp() {
  const admin = (...args: string[]) => {
    const run = spawnSync(
      'docker',
      [
        'compose',
        '-p',
        'bridge-relay-ci',
        '-f',
        '.relay-ci/compose.yaml',
        'exec',
        '-T',
        'api',
        '/relay-admin',
        ...args,
      ],
      { encoding: 'utf8' },
    );
    if (run.status !== 0) throw Error('Relay fixture setup failed');
    return run.stdout.trim();
  };
  const app = admin('create', 'Bridge ' + crypto.randomUUID());
  const key = admin('issue', app).split(/\s+/)[1];
  return new RelayClient({ baseUrl: 'http://127.0.0.1:8080', apiKey: key });
}
it.runIf(process.env.BRIDGE_RELAY_CI === '1')(
  'real pinned Relay API admits one opaque job on retry, isolates applications and cancels queued work',
  async () => {
    const relay = relayApp();
    const peer = relayApp();
    const id = await schedule();
    const logs: unknown[] = [];
    const submit = vi.spyOn(relay, 'submit');
    const batch = () => dispatchReminderBatch(service, relay, (r) => logs.push(r));
    expect((await batch()).submitted).toBe(1);
    const request = submit.mock.calls[0][0];
    const job = await submit.mock.results[0].value;
    const eventId = request.idempotency_key!.split(':')[1];
    expect(request.payload).toEqual({
      destination: 'reminder-events',
      event_id: eventId,
      event_type: 'bridge.reminder.due.v1',
      data: { contract_version: 1 },
    });
    expect((await relay.submit(request)).id).toBe(job.id);
    expect((await relay.list()).jobs).toHaveLength(1);
    expect((await relay.get(job.id)).status).toBe('queued');
    await expect(peer.get(job.id)).rejects.toMatchObject({ kind: 'missing' });
    expect(
      (
        await client.rpc('bridge_reminder_cancel', {
          actor: owner,
          reminder_id: id,
          expected_revision: 1,
        })
      ).data,
    ).toBe(true);
    expect((await batch()).cancelled).toBe(1);
    expect((await relay.get(job.id)).status).toBe('cancelled');
    const output = JSON.stringify([request, logs]);
    for (const forbidden of [
      email,
      owner,
      id,
      instanceId,
      'Synthetic',
      serviceKey,
      'Bearer ',
      'worksheet',
      'offerLetter',
    ])
      expect(output.includes(forbidden)).toBe(false);
  },
  30000,
);

it('clearing progress and deleting an account invalidate stale events', async () => {
  await schedule();
  const [event] = await claimOne();
  const repo = supabaseRepository(client, owner, new AbortController().signal);
  const loaded = await repo.load();
  if (!loaded.ok) throw Error('missing fixture');
  expect((await repo.clear()).ok).toBe(true);
  expect((await listReminders()).data).toEqual([]);
  expect(await deliver(event.event_id)).toBe(204);
  expect((await repo.save(personalSnapshot(loaded.value.state), null)).ok).toBe(true);
  await schedule();
  const [last] = await claimOne();
  expect((await service.auth.admin.deleteUser(owner)).error).toBeNull();
  expect(await deliver(last.event_id)).toBe(204);
  expect(
    (await service.from('reminder_notifications').select().eq('owner_id', owner)).data,
  ).toEqual([]);
  expect((await listReminders()).error).toBeTruthy();
  owner = '';
});
