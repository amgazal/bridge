import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { it, expect, beforeAll } from 'vitest';
import { supabaseRepository } from '../../src/persistence/supabase';
import { personalSnapshot, hydrate } from '../../src/persistence/codec';
import { REQUIREMENT_IDS } from '../../src/types/aiAnalysis';
import { DEMO_STATE } from '../../src/data/demoScenario';
import { createPersonalState } from '../../src/state/initialState';
import { independentInstances, value } from '../contract';
import { readCode } from './mail';

const url = 'http://127.0.0.1:57321';
const key = process.env.BRIDGE_LOCAL_PUBLIC_KEY!;
function client() {
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}
function repository(c: SupabaseClient, id: string) {
  return supabaseRepository(c, id, new AbortController().signal);
}
async function account() {
  const c = client();
  const email = crypto.randomUUID() + '@example.test';
  const password = crypto.randomUUID();
  const signup = await c.auth.signUp({ email, password });
  if (signup.error) throw Error(signup.error.code);
  expect(signup.data.session).toBeNull();
  const { data, error } = await c.auth.verifyOtp({
    email,
    token: await readCode(email, 'Confirm'),
    type: 'email',
  });
  if (error) throw Error(error.code);
  const id = data.user!.id;
  return { c, id, email, password, repo: repository(c, id) };
}
function sample(owner: string) {
  const state = createPersonalState(owner);
  state.profile = { ...DEMO_STATE.profile };
  state.activeWorkflow = 'cpt';
  state.cpt.internship = { ...DEMO_STATE.cpt.internship };
  state.cpt.worksheet.supervisor = 'Synthetic';
  state.cpt.resolvedQuestions = ['supervisor'];
  state.cpt.flaggedForAdviser = ['work-address'];
  const data = personalSnapshot(state);
  return personalSnapshot(
    hydrate({
      ...data,
      cpt: {
        ...data.cpt,
        result: {
          analyzedAt: new Date().toISOString(),
          documentRevision: 0,
          inputRevision: 0,
          source: 'local',
          contractVersion: 2,
          implementationVersion: 2,
          usedDemoLetter: false,
          mismatch: false,
          statuses: Object.fromEntries(REQUIREMENT_IDS.map((k) => [k, 'present'])),
        },
      },
    })!,
  );
}
let a: Awaited<ReturnType<typeof account>>, b: typeof a;
const tables = [
  'profiles',
  'workflow_instances',
  'cpt_preparation',
  'internship_details',
  'worksheet_answers',
  'document_analyses',
  'document_findings',
];
beforeAll(async () => {
  a = await account();
  b = await account();
  await independentInstances(a.repo);
  for (const { id, repo } of [a, b]) {
    const { revision } = value(await repo.load());
    const data = sample(id);
    value(await repo.save(data, revision));
    expect(personalSnapshot(value(await repo.load()).state)).toEqual(data);
  }
}, 30000);
it.each(tables)('%s reads are isolated and all direct writes denied', async (table) => {
  const col = table === 'profiles' ? 'id' : 'owner_id';
  const anon = client();
  expect((await anon.from(table).select()).error).toBeTruthy();
  for (const [own, other] of [
    [a, b],
    [b, a],
  ]) {
    const rows = await own.c.from(table).select();
    expect(rows.data?.length).toBeGreaterThan(0);
    expect(rows.data?.every((row) => row[col] === own.id)).toBe(true);
    for (const c of [own.c, anon]) {
      for (const result of [
        await c
          .from(table)
          .update({ [col]: other.id })
          .eq(col, own.id),
        await c.from(table).insert(rows.data![0]),
        await c.from(table).delete().eq(col, own.id),
      ]) {
        expect(result.error?.code).toBe('42501');
      }
    }
  }
});
it('checks export authorization and versioned sanitized findings', async () => {
  const current = value(await a.repo.load());
  const result = await a.c.rpc('bridge_export', { actor: a.id });
  expect(result.error).toBeNull();
  expect(result.data.snapshot.cpt.result).toMatchObject({
    contractVersion: 2,
    implementationVersion: 2,
  });
  for (const other of [client(), b.c])
    expect((await other.rpc('bridge_export', { actor: a.id })).error).toBeTruthy();
  expect((await b.c.rpc('bridge_export', { actor: b.id })).data.reminders).toEqual([]);
  const payload = personalSnapshot(current.state);
  Object.assign(payload.cpt.result!, { implementationVersion: 3 });
  expect(
    (await a.c.rpc('bridge_write', { actor: a.id, payload, expected: current.revision })).status,
  ).toBe(422);
});
it('rejects anonymous and foreign RPCs and nested foreign owners', async () => {
  for (const c of [client(), b.c]) {
    expect((await c.rpc('bridge_load', { actor: a.id })).error).toBeTruthy();
    expect(
      (await c.rpc('bridge_write', { actor: a.id, payload: null, expected: null })).error,
    ).toBeTruthy();
  }
  const { state, revision } = value(await a.repo.load());
  const payload = personalSnapshot(state);
  payload.cpt.ownerId = b.id;
  expect((await a.c.rpc('bridge_write', { actor: a.id, payload, expected: revision })).status).toBe(
    422,
  );
  expect(value(await a.repo.load()).revision).toBe(revision);
});
it('rolls back invalid children, incomplete findings and stale analysis', async () => {
  const old = value(await a.repo.load());
  for (const edit of ['hours', 'changed', 'missing', 'revision', 'extra', 'foreign']) {
    const payload = personalSnapshot(old.state);
    if (edit === 'changed') payload.cpt.internship.role = 'Changed without revision';
    if (edit === 'hours') payload.cpt.internship.hoursPerWeek = '61';
    if (edit === 'missing') Reflect.deleteProperty(payload.cpt.result!.statuses, 'duties');
    if (edit === 'revision') payload.cpt.documentRevision++;
    if (edit === 'extra') Object.assign(payload.cpt.result!, { text: 'excluded' });
    if (edit === 'foreign')
      payload.cpt.instanceId = value(await b.repo.load()).state.cpt.instanceId;
    expect(
      (await a.c.rpc('bridge_write', { actor: a.id, payload, expected: old.revision })).error,
    ).toBeTruthy();
    expect(value(await a.repo.load())).toEqual(old);
  }
});
it('one concurrent save wins, clear rejects stale writers and preserves the other account', async () => {
  const other = value(await b.repo.load());
  const second = repository(a.c, a.id);
  const { revision, state } = value(await second.load());
  const data = personalSnapshot(state);
  const pair = await Promise.all([second.save(data, revision), a.repo.save(data, revision)]);
  expect(pair.filter((r) => r.ok)).toHaveLength(1);
  expect(pair).toContainEqual({ ok: false, error: 'conflict' });
  const latest = value(await a.repo.load());
  value(await a.repo.clear());
  expect(await second.save(data, latest.revision)).toEqual({ ok: false, error: 'conflict' });
  for (const table of tables.slice(1)) expect((await a.c.from(table).select()).data).toEqual([]);
  expect(value(await b.repo.load())).toEqual(other);
  value(await a.repo.save(sample(a.id), null));
});
it('rejects unprojected input, handles transport failure and abort', async () => {
  const data = sample(a.id);
  const token = value(await a.repo.load()).revision;
  expect(
    await a.repo.save({ ...data, cpt: Object.assign(data.cpt, { text: 'private' }) }, token),
  ).toEqual({ ok: false, error: 'invalid' });
  const controller = new AbortController();
  const repo = supabaseRepository(a.c, a.id, controller.signal);
  controller.abort();
  expect((await repo.load()).ok).toBe(false);
  const offline = createClient(url, key, {
    global: {
      fetch: async () => {
        throw Error('offline');
      },
    },
  });
  expect(await repository(offline, a.id).load()).toEqual({ ok: false, error: 'unavailable' });
}, 20000);
it('refreshes and rejects a still-unexpired token after logout', async () => {
  const { data } = await a.c.auth.refreshSession();
  const old = createClient(url, key, { accessToken: async () => data.session!.access_token });
  expect((await old.rpc('bridge_load', { actor: a.id })).error).toBeNull();
  expect((await a.c.auth.signOut({ scope: 'local' })).error).toBeNull();
  expect((await old.rpc('bridge_load', { actor: a.id })).error).toBeTruthy();
  expect((await old.from('profiles').select()).data).toEqual([]);
});

it('commits duplicate imports once and rejects mismatched replays or stale imports', async () => {
  const { repo, id } = await account();
  const empty = value(await repo.load());
  const data = sample(id);
  const key = crypto.randomUUID();
  const saved = value(await repo.save(data, empty.revision, key, true));
  expect(value(await repo.save(data, null, key, true))).toBe(saved);
  data.profile.major = 'Other';
  expect(await repo.save(data, saved, key, true)).toEqual({ ok: false, error: 'conflict' });
  expect(await repo.save(data, null, crypto.randomUUID(), true)).toEqual({
    ok: false,
    error: 'conflict',
  });
  expect(value(await repo.load()).revision).toBe(saved);
  value(await repo.clear());
  expect((await repo.save(data, saved, key, true)).ok).toBe(false);
});
it('two independent logins restore progress, deduplicate lost acknowledgments and enforce CAS', async () => {
  const { repo, id, email, password } = await account();
  const second = client();
  expect((await second.auth.signInWithPassword({ email, password })).error).toBeNull();
  const peer = repository(second, id);
  value(await repo.load());
  const data = sample(id);
  const op = crypto.randomUUID();
  const token = value(await repo.save(data, null, op));
  expect(value(await peer.load()).revision).toBe(token);
  expect(value(await repo.save(data, null, op))).toBe(token);
  const results = await Promise.all([repo.save(data, token), peer.save(data, token)]);
  expect(results.filter((r) => r.ok)).toHaveLength(1);
  expect(results).toContainEqual({ ok: false, error: 'conflict' });
});
it('only a new same-owner password session may delete and every old session loses access', async () => {
  const { repo, id, c, email, password } = await account();
  value(await repo.load());
  const payload = sample(id);
  const expected = value(await repo.save(payload, null));
  const challenge = (await c.rpc('bridge_begin_deletion')).data;
  expect(challenge).toBeTruthy();
  for (const who of [client(), c, b.c])
    expect((await who.rpc('bridge_delete_account', { challenge })).error).toBeTruthy();
  const fresh = client();
  expect((await fresh.auth.signInWithPassword({ email, password })).error).toBeNull();
  expect((await fresh.rpc('bridge_delete_account', { challenge })).data).toBe(true);
  for (const who of [c, fresh]) {
    expect((await who.rpc('bridge_load', { actor: id })).error).toBeTruthy();
    for (const revision of [null, expected])
      expect(
        (await who.rpc('bridge_write', { actor: id, payload, expected: revision })).error,
      ).toBeTruthy();
    expect((await who.auth.refreshSession()).error).toBeTruthy();
  }
  expect((await client().auth.signInWithPassword({ email, password })).error).toBeTruthy();
});
