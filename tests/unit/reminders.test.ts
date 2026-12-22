// @vitest-environment node
import { createHmac } from 'node:crypto';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { RelayClient, RelayError } from '@amgazal/relay-sdk';
import type { SupabaseClient } from '@supabase/supabase-js';
import { expect, it } from 'vitest';
import { dispatchReminderBatch } from '../../src/server/reminders/dispatcher';
import { verifyReminderWebhook } from '../../netlify/functions/shared/relay-webhook';

const secret = 'synthetic-reminder-webhook-secret-0001';
const eventId = '00000000-0000-4000-8000-000000000001';
const now = 1_800_000_000_000;

function signedHeaders(body: Uint8Array, timestamp = String(now / 1000), id = eventId): Headers {
  const signature = createHmac('sha256', secret)
    .update(timestamp + '.' + id + '.')
    .update(body)
    .digest('hex');
  return new Headers({
    'x-relay-event-id': id,
    'x-relay-timestamp': timestamp,
    'x-relay-signature': `sha256=${signature}`,
  });
}

it('verifies the raw Relay webhook bytes and rejects replayed timestamps', () => {
  const body = Buffer.from(
    '{ "event_id": "' +
      eventId +
      '", "event_type": "bridge.reminder.due.v1", "data": { "contract_version": 1 } }\n',
  );
  expect(verifyReminderWebhook(body, signedHeaders(body), secret, now)).toEqual({
    ok: true,
    event: { eventId, eventType: 'bridge.reminder.due.v1' },
  });
  expect(verifyReminderWebhook(body, signedHeaders(body), secret, now + 301_000)).toEqual({
    ok: false,
    status: 401,
  });
  const changed = Buffer.from(body);
  changed[1] = 9;
  expect(verifyReminderWebhook(changed, signedHeaders(body), secret, now)).toEqual({
    ok: false,
    status: 401,
  });
});

it('rejects unknown webhook fields and contract versions after valid signature verification', () => {
  for (const body of [
    Buffer.from(
      JSON.stringify({
        event_id: eventId,
        event_type: 'bridge.reminder.due.v1',
        data: { contract_version: 1 },
        email: 'synthetic@example.test',
      }),
    ),
    Buffer.from(
      JSON.stringify({
        event_id: eventId,
        event_type: 'bridge.reminder.due.v1',
        data: { contract_version: 2 },
      }),
    ),
  ]) {
    expect(verifyReminderWebhook(body, signedHeaders(body), secret, now)).toEqual({
      ok: false,
      status: 400,
    });
  }
});

async function listen(server: Server): Promise<string> {
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address() as AddressInfo;
  return `http://127.0.0.1:${address.port}`;
}

async function close(server: Server): Promise<void> {
  server.closeAllConnections();
  await new Promise<void>((resolve) => server.close(() => resolve()));
}

it('submits only opaque event metadata and reuses the same idempotency key after lost acknowledgment', async () => {
  const requests: Array<{ authorization: string; body: Record<string, unknown> }> = [];
  let submissions = 0;
  const server = createServer(async (request, response) => {
    const chunks: Buffer[] = [];
    for await (const chunk of request) chunks.push(Buffer.from(chunk));
    requests.push({
      authorization: String(request.headers.authorization),
      body: JSON.parse(Buffer.concat(chunks).toString('utf8')) as Record<string, unknown>,
    });
    submissions++;
    if (submissions === 1) {
      response.socket?.destroy();
      return;
    }
    response.writeHead(201, { 'content-type': 'application/json' }).end(
      JSON.stringify({
        id: '00000000-0000-4000-8000-000000000002',
        type: 'webhook.deliver',
        queue: 'default',
        status: 'queued',
        priority: 0,
        attempt_count: 0,
        max_attempts: 5,
        scheduled_at: new Date().toISOString(),
      }),
    );
  });
  const baseUrl = await listen(server);
  const lease = '00000000-0000-4000-8000-000000000003';
  const claim = {
    event_id: eventId,
    action: 'submit',
    lease_token: lease,
    delay_seconds: 30,
    relay_job_id: null,
    attempts: 1,
  };
  const databaseCalls: Array<[string, Record<string, unknown>]> = [];
  const database = {
    async rpc(name: string, args: Record<string, unknown>) {
      databaseCalls.push([name, args]);
      return {
        data: name === 'bridge_reminder_claim' ? [claim] : 'submitted',
        error: null,
      };
    },
  } as unknown as Pick<SupabaseClient, 'rpc'>;
  const relay = new RelayClient({ baseUrl, apiKey: 'server-only-synthetic-key', timeoutMs: 200 });
  const logs: Array<Record<string, string | number>> = [];
  try {
    const failed = await dispatchReminderBatch(database, relay, (record) => logs.push(record));
    const succeeded = await dispatchReminderBatch(database, relay, (record) => logs.push(record));
    expect(failed.failed).toBe(1);
    expect(succeeded.submitted).toBe(1);
    expect(requests).toHaveLength(2);
    expect(requests[0].authorization).toBe('Bearer server-only-synthetic-key');
    expect(requests[0].body).toEqual(requests[1].body);
    expect(requests[0].body).toEqual({
      type: 'webhook.deliver',
      queue: 'default',
      payload: {
        destination: 'reminder-events',
        event_id: eventId,
        event_type: 'bridge.reminder.due.v1',
        data: { contract_version: 1 },
      },
      delay_seconds: 30,
      max_attempts: 5,
      idempotency_key: `bridge-reminder:${eventId}:v1`,
    });
    expect(JSON.stringify(requests[0].body)).not.toMatch(
      /email|profile|student|worksheet|letter|token/i,
    );
    expect(databaseCalls.map(([name]) => name)).toEqual([
      'bridge_reminder_claim',
      'bridge_reminder_submission_failed',
      'bridge_reminder_claim',
      'bridge_reminder_submission_succeeded',
    ]);
    expect(JSON.stringify(logs)).not.toContain('server-only-synthetic-key');
  } finally {
    await close(server);
  }
});

it('rejects missing and duplicate signature headers, future timestamps and mismatched event IDs', () => {
  const body = Buffer.from(
    JSON.stringify({
      event_id: eventId,
      event_type: 'bridge.reminder.due.v1',
      data: { contract_version: 1 },
    }),
  );
  const duplicate = signedHeaders(body);
  duplicate.append('x-relay-signature', duplicate.get('x-relay-signature')!);
  for (const headers of [new Headers(), duplicate, signedHeaders(body, String(now / 1000 + 301))]) {
    expect(verifyReminderWebhook(body, headers, secret, now)).toEqual({ ok: false, status: 401 });
  }
  expect(
    verifyReminderWebhook(body, signedHeaders(body, undefined, crypto.randomUUID()), secret, now),
  ).toEqual({ ok: false, status: 400 });
});

it('reconciles an already cancelled job and refuses to count a stale lease as success', async () => {
  const id = crypto.randomUUID();
  const calls: string[] = [];
  const relay = {
    cancel: async () => {
      throw new RelayError('conflict', 409);
    },
    get: async () => ({ status: 'cancelled' }),
  } as unknown as RelayClient;
  let lost = false;
  const db = {
    rpc: async (name: string) => {
      calls.push(name);
      return {
        data:
          name === 'bridge_reminder_claim'
            ? [
                {
                  event_id: eventId,
                  action: 'cancel',
                  lease_token: crypto.randomUUID(),
                  delay_seconds: 10,
                  relay_job_id: id,
                  attempts: 2,
                },
              ]
            : lost
              ? 'lease_lost'
              : 'cancelled',
        error: null,
      };
    },
  } as unknown as Pick<SupabaseClient, 'rpc'>;
  expect((await dispatchReminderBatch(db, relay, () => {})).cancelled).toBe(1);
  expect(calls).toEqual(['bridge_reminder_claim', 'bridge_reminder_cancel_succeeded']);
  lost = true;
  expect(await dispatchReminderBatch(db, relay, () => {})).toMatchObject({
    failed: 1,
    cancelled: 0,
  });
});
