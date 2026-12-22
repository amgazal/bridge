import { expect, it, vi } from 'vitest';
import { createBridge } from '../../src/state/createBridge';
import { createCptInstance, createPersonalState } from '../../src/state/initialState';
import { memoryRepository, type ProgressRepository } from '../../src/persistence/repository';
import { personalSnapshot } from '../../src/persistence/codec';
import {
  changeDocument,
  currentAnalysis,
  editQuestion,
  questionState,
  selectInstance,
} from '../../src/domain/workflow';
import { DEMO_STATE } from '../../src/data/demoScenario';
import { DEMO_OFFER_LETTER } from '../../src/data/demoOfferLetter';
import { analyzeOfferLetter } from '../../src/utils/offerLetterAnalyzer';
import { progressSession } from '../../src/state/progressSession';
import { cptEngine } from '../../src/workflows/cpt/engine';

function mounted(repo: ProgressRepository = memoryRepository()) {
  const app = createBridge(repo);
  app.subscribe(() => {});
  return () => app.context(app.snapshot());
}
const submission = {
  text: DEMO_OFFER_LETTER,
  analysis: analyzeOfferLetter(DEMO_OFFER_LETTER, DEMO_STATE.cpt.internship),
  usedDemoLetter: false,
};
const id = 'academic-connection';

it('keeps response and follow-up independent and reopens edits', () => {
  let cpt = createPersonalState().cpt;
  expect(questionState(cpt, id)).toMatchObject({ response: 'unanswered', followUp: 'none' });
  cpt = editQuestion(cpt, id, { kind: 'toggle-flag' });
  cpt = editQuestion(cpt, id, { kind: 'answer', value: 'not-sure' });
  expect(questionState(cpt, id)).toMatchObject({ response: 'uncertain', followUp: 'flagged' });
  expect(editQuestion(cpt, id, { kind: 'resolve' })).toBe(cpt);
  cpt = editQuestion(cpt, id, { kind: 'answer', value: 'Example' });
  expect(questionState(cpt, id)).toMatchObject({ response: 'answered', followUp: 'flagged' });
  cpt = editQuestion(cpt, id, { kind: 'resolve' });
  expect(questionState(cpt, id)).toMatchObject({ response: 'answered', followUp: 'resolved' });
  cpt = editQuestion(cpt, id, { kind: 'answer', value: 'Updated' });
  expect(questionState(cpt, id).followUp).toBe('none');
  expect(editQuestion(cpt, 'nonexistent', { kind: 'toggle-flag' })).toBe(cpt);
});
it('isolates workflow progress while sharing the profile', () => {
  const state = createPersonalState();
  state.cpt.reviewedRequirements = true;
  const second = selectInstance(state, createCptInstance(state.profileId));
  second.cpt = editQuestion(second.cpt, id, { kind: 'toggle-flag' });
  expect(cptEngine.progress(second).completed).toBe(0);
  const first = selectInstance(second, state.cpt);
  expect(cptEngine.progress(first).completed).toBe(1);
  expect(first.cpt.flaggedForAdviser).toEqual([]);
  expect(first.profile).toBe(second.profile);
  expect(() => selectInstance(first, createPersonalState().cpt)).toThrow();
  expect(() => personalSnapshot({ ...state, otherInstances: [state.cpt] })).toThrow();
});
it('rejects preview selection and sample submissions in personal state', () => {
  const get = mounted();
  get().setActiveWorkflow('opt');
  get().saveOfferLetter({ ...submission, usedDemoLetter: true });
  expect(get().state.activeWorkflow).toBeNull();
  expect(get().state.cpt.offerLetter.analysis).toBeNull();
});
it('discards old requests, duplicate completions and revisions invalidated by editing', () => {
  const get = mounted();
  const earlier = get().beginAnalysis();
  const later = get().beginAnalysis();
  later(submission);
  earlier({ ...submission, text: 'wrong' });
  later({ ...submission, text: 'duplicate' });
  expect(get().state.cpt.offerLetter.text).toBe(submission.text);
  const pending = get().beginAnalysis();
  get().clearOfferLetter();
  pending(submission);
  expect(get().state.cpt.documentRevision).toBe(1);
  expect(currentAnalysis(get().state.cpt)).toBeNull();
  const next = get().beginAnalysis();
  get().saveInternship(DEMO_STATE.cpt.internship);
  next(submission);
  expect(currentAnalysis(get().state.cpt)).toBeNull();
  get().saveOfferLetter(submission);
  get().saveInternship({ ...DEMO_STATE.cpt.internship });
  expect(get().state.cpt.inputRevision).toBe(1);
  expect(currentAnalysis(get().state.cpt)).toEqual(submission.analysis);
});
it('stale in-memory results cannot advance the engine or be persisted', () => {
  const state = structuredClone({ ...DEMO_STATE, demoMode: false });
  state.cpt = changeDocument(state.cpt);
  state.cpt.offerLetter.analysis = submission.analysis;
  expect(cptEngine.getNextAction(state).id).toBe('check-offer-letter');
  expect(personalSnapshot(state).cpt.result).toBeNull();
});
it('projects only sanitized findings before even an asynchronous adapter sees the data', () => {
  const save = vi.fn(memoryRepository().save);
  const get = mounted({ ...memoryRepository(), save });
  get().saveOfferLetter(submission);
  get().startDemo();
  get().setWorksheetAnswer(id, 'Demo secret');
  get().saveOfferLetter({ ...submission, usedDemoLetter: true });
  get().exitDemo();
  expect(save).toHaveBeenCalledTimes(1);
  expect(JSON.stringify(save.mock.calls)).not.toMatch(
    /Daniel Okafor|Demo secret|evidence|consistencyNotes|Amara/,
  );
  expect(get().state.cpt.offerLetter.text).toBe(submission.text);
});
function gate() {
  let release!: () => void;
  const promise = new Promise<void>((resolve) => {
    release = resolve;
  });
  return { promise, release };
}
it('serializes and coalesces slow writes without losing the last edit', async () => {
  const repo = memoryRepository();
  const hold = gate();
  const save = vi.fn(async (...args: Parameters<ProgressRepository['save']>) => {
    await hold.promise;
    return repo.save(...args);
  });
  const get = mounted({ ...repo, save });
  for (const value of ['first', 'second', 'last']) get().setWorksheetAnswer(id, value);
  expect(save).toHaveBeenCalledTimes(1);
  hold.release();
  await vi.waitFor(() => expect(save).toHaveBeenCalledTimes(2));
  const loaded = await repo.load();
  expect(loaded.ok && loaded.value.state.cpt.worksheet[id]).toBe('last');
  expect(get().storageError).toBe(false);
});
it('drops unsent edits and orders deletion after an uninterruptible old save', async () => {
  const repo = memoryRepository();
  const hold = gate();
  const order: string[] = [];
  const get = mounted({
    ...repo,
    save: async (data, expected) => {
      await hold.promise;
      order.push(data.cpt.worksheet[id]);
      return repo.save(data, expected);
    },
    clear: () => {
      order.push('clear');
      return repo.clear();
    },
  });
  get().setWorksheetAnswer(id, 'old');
  get().setWorksheetAnswer(id, 'discard');
  get().resetAll();
  get().setWorksheetAnswer(id, 'new');
  hold.release();
  await vi.waitFor(() => expect(order).toEqual(['old', 'clear', 'new']));
  const loaded = await repo.load();
  expect(loaded.ok && loaded.value.state.cpt.worksheet[id]).toBe('new');
});
it('rejects late hydration after deletion', async () => {
  const repo = memoryRepository();
  const old = createPersonalState();
  old.profile.major = 'Example';
  const hold = gate();
  const session = progressSession({
    ...repo,
    load: async () => {
      await hold.promise;
      return { ok: true, value: { state: old, revision: null } };
    },
  });
  session.subscribe(() => {});
  expect(session.snapshot().loading).toBe(true);
  session.clear();
  hold.release();
  await hold.promise;
  await Promise.resolve();
  expect(session.snapshot().state.profile.major).toBe('');
});
it('surfaces asynchronous repository rejection', async () => {
  const get = mounted({
    ...memoryRepository(),
    save: async () => {
      throw new Error('offline');
    },
  });
  get().setWorksheetAnswer(id, 'Example');
  await vi.waitFor(() => expect(get().persistenceError).toBe('unavailable'));
  expect(get().state.cpt.worksheet[id]).toBe('Example');
});
