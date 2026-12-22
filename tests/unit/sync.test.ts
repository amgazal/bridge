import { it, expect, vi } from 'vitest';
import { createCptInstance, createPersonalState } from '../../src/state/initialState';
import { personalSnapshot } from '../../src/persistence/codec';
import { forAccount } from '../../src/persistence/transfer';
import { progressSession } from '../../src/state/progressSession';
import { memoryRepository, type ProgressRepository } from '../../src/persistence/repository';

it('maps sanitized active and inactive guest attempts deterministically per destination', async () => {
  const guest = createPersonalState();
  guest.cpt.offerLetter.text = 'Synthetic excluded letter';
  guest.otherInstances.push(createCptInstance(guest.profileId));
  guest.otherInstances[0].worksheet.supervisor = 'Synthetic supervisor';
  const copy = { data: personalSnapshot(guest), revision: crypto.randomUUID() };
  const owner = crypto.randomUUID();
  const data = await forAccount(copy, owner);
  expect(await forAccount(copy, owner)).toEqual(data);
  expect(data.profileId).toBe(owner);
  expect(data.cpt.ownerId).toBe(owner);
  expect(data.otherInstances[0].ownerId).toBe(owner);
  expect(data.otherInstances[0].instanceId).not.toBe(data.cpt.instanceId);
  expect(data.otherInstances[0].worksheet.supervisor).toBe('Synthetic supervisor');
  expect((await forAccount(copy, crypto.randomUUID())).cpt.instanceId).not.toBe(
    data.cpt.instanceId,
  );
  expect(JSON.stringify(data)).not.toContain('Synthetic excluded letter');
  expect(guest.profileId).toBe(copy.data.profileId);
});

function editor(overrides: Partial<ProgressRepository>) {
  const state = createPersonalState();
  const sync = progressSession({
    ...memoryRepository(),
    owner: state.profileId,
    load: () => ({ ok: true, value: { state, revision: null } }),
    ...overrides,
  });
  sync.subscribe(() => {});
  return sync;
}
it('keeps the original uncertain request separate from edits made before retry', () => {
  const attempts: string[] = [];
  const answers: string[] = [];
  const sync = editor({
    save(data, _, id) {
      attempts.push(id!);
      answers.push(data.profile.major ?? '');
      return attempts.length === 1
        ? { ok: false, error: 'unavailable' }
        : { ok: true, value: crypto.randomUUID() };
    },
  });
  for (const major of ['First', 'Second']) {
    const state = sync.snapshot().state;
    sync.update({ ...state, profile: { ...state.profile, major } });
  }
  expect(sync.snapshot().status).toBe('failed');
  sync.retry();
  expect(sync.snapshot().status).toBe('saved');
  expect(answers).toEqual(['First', 'First', 'Second']);
  expect(attempts[0]).toEqual(attempts[1]);
  expect(attempts[1]).not.toEqual(attempts[2]);
});
it('holds new writes until a failed clear is acknowledged', () => {
  const order: string[] = [];
  const sync = editor({
    clear(id) {
      order.push(id!);
      return order.length === 1
        ? { ok: false, error: 'unavailable' }
        : { ok: true, value: undefined };
    },
    save() {
      order.push('save');
      return { ok: true, value: 'saved' };
    },
  });
  sync.clear();
  sync.update({ ...sync.snapshot().state, activeWorkflow: 'cpt' });
  expect(order).toHaveLength(1);
  sync.retry();
  expect(order).toEqual([order[0], order[0], 'save']);
});
it('uses the reviewed saved version only after confirmation and discards queued drafts', async () => {
  const save = vi.fn<ProgressRepository['save']>(() => ({ ok: false, error: 'conflict' }));
  const sync = editor({
    save,
    inspect: async () => ({ ok: true, value: { state: saved, revision: 'remote' } }),
  });
  const saved = createPersonalState(sync.snapshot().state.profileId);
  saved.profile.major = 'Saved';
  const draft = createPersonalState(saved.profileId);
  draft.profile.major = 'Draft';
  sync.update(draft);
  await sync.review();
  expect(sync.snapshot().state.profile.major).toBe('Draft');
  sync.resolve(false);
  expect(sync.snapshot().state.profile.major).toBe('Saved');
  sync.retry();
  expect(save).toHaveBeenCalledTimes(1);
});
