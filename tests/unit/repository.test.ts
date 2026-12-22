// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { browserRepository, memoryRepository, type Result } from '../../src/persistence/repository';
import { personalSnapshot } from '../../src/persistence/codec';
import { createPersonalState, createCptInstance } from '../../src/state/initialState';
import { selectInstance } from '../../src/domain/workflow';
import { DEMO_STATE } from '../../src/data/demoScenario';
import { REQUIREMENT_IDS } from '../../src/types/aiAnalysis';

function value<T>(result: Result<T>): T {
  if (!result.ok) throw new Error(result.error);
  return result.value;
}
const key = 'bridge.state';
const v4 = {
  version: 4,
  activeWorkflow: 'cpt',
  profile: DEMO_STATE.profile,
  cpt: {
    internship: DEMO_STATE.cpt.internship,
    worksheet: { supervisor: 'Example', 'work-address': 'Synthetic street' },
    flaggedForAdviser: ['supervisor'],
    reviewedRequirements: true,
    offerLetter: { text: 'legacy secret' },
    result: {
      source: 'local',
      mismatch: false,
      analyzedAt: '2026-10-12T12:00:00.000Z',
      usedDemoLetter: false,
      evidence: 'legacy secret',
      statuses: Object.fromEntries(REQUIREMENT_IDS.map((id) => [id, 'present'])),
    },
  },
};
afterEach(() => localStorage.clear());
describe.each(['browser', 'memory'])('%s repository', (kind) => {
  function fixture(raw?: string) {
    const records = new Map<string, string>();
    const browser = kind === 'browser';
    const put = (name: string, text: string) =>
      browser ? localStorage.setItem(name, text) : records.set(name, text);
    const read = (name: string = key) =>
      browser ? localStorage.getItem(name) : (records.get(name) ?? null);
    if (raw) put(key, raw);
    return { repo: browser ? browserRepository() : memoryRepository(records), read, put };
  }
  it('preserves independent instances, identities and answers in arbitrary edit order', async () => {
    const { repo } = fixture();
    const first = value(await repo.load());
    expect(first.revision).toBeNull();
    const state = first.state;
    state.cpt.worksheet = { supervisor: 'First', 'academic-connection': 'Example' };
    state.cpt.flaggedForAdviser = ['supervisor', 'work-address'];
    const next = selectInstance(state, createCptInstance(state.profileId));
    next.cpt.worksheet.supervisor = 'Second';
    const token = value(await repo.save(personalSnapshot(next), null));
    const restored = value(await repo.load());
    expect(restored.revision).toBe(token);
    expect(restored.state.cpt.instanceId).toBe(next.cpt.instanceId);
    expect(restored.state.cpt.worksheet.supervisor).toBe('Second');
    expect(restored.state.otherInstances[0].worksheet).toEqual(state.cpt.worksheet);
    expect(restored.state.otherInstances[0].instanceId).toBe(state.cpt.instanceId);
    expect(restored.state.profileId).toBe(state.profileId);
  });
  it('migrates v4 sanitized results once and drops raw content', async () => {
    const { repo, read } = fixture(JSON.stringify(v4));
    const migrated = value(await repo.load());
    expect(migrated.state.version).toBe(5);
    expect(migrated.state.profile).toEqual(v4.profile);
    expect(migrated.state.cpt).toMatchObject({
      internship: v4.cpt.internship,
      worksheet: v4.cpt.worksheet,
      reviewedRequirements: true,
      flaggedForAdviser: ['supervisor'],
      offerLetter: { text: '', analysis: { score: 100 } },
    });
    expect(read()).not.toContain('legacy secret');
    expect(value(await repo.load())).toEqual(migrated);
  });
  it.each([1, 2, 3])('upgrades v%i without restoring outdated analysis', async (version) => {
    const { repo, put, read } = fixture();
    const legacy = version === 3 ? key : key + '.v' + version;
    put(
      legacy,
      JSON.stringify({
        version,
        profile: v4.profile,
        ...(version === 1 ? v4.cpt : { cpt: v4.cpt }),
      }),
    );
    const { state } = value(await repo.load());
    expect(state.cpt.internship).toEqual(v4.cpt.internship);
    expect(state.cpt.offerLetter.analysis).toBeNull();
    expect(read()).not.toContain('legacy secret');
    if (legacy !== key) expect(read(legacy)).toBeNull();
  });
  it('drops a mismatched result, foreign and duplicate instances, and malformed answers', async () => {
    const { repo, put } = fixture(JSON.stringify(v4));
    const { state } = value(await repo.load());
    const data = personalSnapshot(state);
    put(
      key,
      JSON.stringify({
        ...data,
        cpt: {
          ...data.cpt,
          documentRevision: 2,
          worksheet: { supervisor: 'Example', 'work-address': 5 },
        },
        otherInstances: [
          data.cpt,
          { ...data.cpt, ownerId: crypto.randomUUID(), instanceId: crypto.randomUUID() },
        ],
      }),
    );
    const repaired = value(await repo.load()).state;
    expect(repaired.otherInstances).toEqual([]);
    expect(repaired.cpt.worksheet).toEqual({ supervisor: 'Example' });
    expect(repaired.cpt.offerLetter.analysis).toBeNull();
  });
  it('prevents stale replacement and resurrection after deletion', async () => {
    const { repo, put, read } = fixture();
    const data = personalSnapshot(createPersonalState());
    const first = value(await repo.save(data, null));
    const second = value(await repo.save(data, first));
    expect(await repo.save(data, first)).toEqual({ ok: false, error: 'conflict' });
    put('bridge.state.v1', 'old');
    put('bridge.state.v2', 'old');
    put('other', 'keep');
    value(await repo.clear());
    expect(await repo.save(data, second)).toEqual({ ok: false, error: 'conflict' });
    expect([read(), read(key + '.v1'), read(key + '.v2')]).toEqual([null, null, null]);
    expect(read('other')).toBe('keep');
    expect(value(await repo.load()).state.profileId).not.toBe(data.profileId);
  });
  it('rejects invalid state and unexpected raw fields', async () => {
    const { repo, read } = fixture();
    const data = personalSnapshot(createPersonalState());
    const invalid = { ...data, cpt: { ...data.cpt, text: 'private' } };
    expect(await repo.save(invalid, null)).toEqual({ ok: false, error: 'invalid' });
    expect(read()).toBeNull();
    expect(() => personalSnapshot(DEMO_STATE)).toThrow();
  });
  it('reports unreadable JSON', async () => {
    expect(await fixture('{').repo.load()).toEqual({ ok: false, error: 'invalid' });
  });
  it('leaves future records intact', async () => {
    const { repo, read } = fixture('{"version":99}');
    expect(await repo.load()).toEqual({ ok: false, error: 'unsupported' });
    expect(await repo.save(personalSnapshot(createPersonalState()), null)).toEqual({
      ok: false,
      error: 'unsupported',
    });
    expect(read()).toBe('{"version":99}');
  });
});

it('a failed legacy upgrade keeps the original source until a successful retry', async () => {
  const records = new Map([[key + '.v2', JSON.stringify({ ...v4, version: 2 })]]);
  const original = records.set.bind(records);
  records.set = () => {
    throw new Error('Quota');
  };
  const repo = memoryRepository(records);
  const failed = value(await repo.load());
  expect(failed.warning).toBe('unavailable');
  expect(failed.state.cpt.internship).toEqual(v4.cpt.internship);
  expect(records.has(key + '.v2')).toBe(true);
  records.set = original;
  const recovered = value(await repo.load());
  expect(recovered.warning).toBeUndefined();
  expect(records.has(key + '.v2')).toBe(false);
  expect(records.get(key)).not.toContain('legacy secret');
});

it('rejects malformed revision metadata without losing other valid fields', async () => {
  const records = new Map([[key, JSON.stringify(v4)]]);
  const repo = memoryRepository(records);
  value(await repo.load());
  const data = JSON.parse(records.get(key)!);
  data.cpt.inputRevision = 'invalid';
  data.cpt.flaggedForAdviser.push(null);
  records.set(key, JSON.stringify(data));
  const { state } = value(await repo.load());
  expect(state.cpt.offerLetter.analysis).toBeNull();
  expect(state.cpt.flaggedForAdviser).toEqual(['supervisor']);
  expect(state.cpt.internship).toEqual(v4.cpt.internship);
});
