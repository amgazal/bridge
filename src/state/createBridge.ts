import { DEMO_STATE } from '../data/demoScenario';
import { changeDocument, changeInternship, editQuestion, sameRevision } from '../domain/workflow';
import type { ProgressRepository } from '../persistence/repository';
import type { CptWorkflowState } from '../types';
import type { BridgeContextValue, LetterSubmission } from './BridgeContext';
import { progressSession } from './progressSession';

export function createBridge(repository: ProgressRepository) {
  const store = progressSession(repository);
  let latestRequest = 0;

  function context(view: ReturnType<typeof store.snapshot>): BridgeContextValue {
    const { state, session } = view;
    const current = () => store.snapshot().state;
    const active = () =>
      session === store.snapshot().session && current().cpt.instanceId === state.cpt.instanceId;
    function updateCpt(next: CptWorkflowState) {
      if (active() && next !== current().cpt) store.update({ ...current(), cpt: next });
    }
    // The completion closes over the starting instance, revision pair and request order.
    function beginAnalysis() {
      if (!active() || !sameRevision(state.cpt, current().cpt)) return () => {};
      const request = ++latestRequest;
      return ({ text, analysis, usedDemoLetter }: LetterSubmission) => {
        const cpt = current().cpt;
        if (!active() || request !== latestRequest || !sameRevision(state.cpt, cpt)) return;
        if (usedDemoLetter && !state.demoMode) return;
        latestRequest++;
        updateCpt({
          ...cpt,
          offerLetter: {
            text,
            analysis,
            usedDemoLetter,
            analyzedAt: new Date().toISOString(),
            documentRevision: cpt.documentRevision,
            inputRevision: cpt.inputRevision,
          },
        });
      };
    }
    return {
      state,
      sync: store,
      storageError: !!view.error,
      persistenceError: view.error,
      setActiveWorkflow(workflow) {
        if (active() && workflow === 'cpt')
          store.update({ ...current(), activeWorkflow: workflow });
      },
      saveProfile(profile) {
        if (active())
          store.update({ ...current(), activeWorkflow: 'cpt', profile: { ...profile } });
      },
      saveInternship: (internship) => updateCpt(changeInternship(current().cpt, internship)),
      beginAnalysis,
      saveOfferLetter: (input) => beginAnalysis()(input),
      clearOfferLetter: () => updateCpt(changeDocument(current().cpt)),
      setWorksheetAnswer: (id, value) =>
        updateCpt(editQuestion(current().cpt, id, { kind: 'answer', value })),
      toggleAdviserFlag: (id) =>
        updateCpt(editQuestion(current().cpt, id, { kind: 'toggle-flag' })),
      resolveQuestion: (id) => updateCpt(editQuestion(current().cpt, id, { kind: 'resolve' })),
      setReviewedRequirements: (reviewed) =>
        updateCpt({ ...current().cpt, reviewedRequirements: reviewed }),
      startDemo: () => {
        if (active()) store.enterDemo(DEMO_STATE);
      },
      exitDemo: () => {
        if (active()) store.exitDemo();
      },
      resetAll: () => {
        if (active() && !state.demoMode) store.clear();
      },
    };
  }
  return { subscribe: store.subscribe, snapshot: store.snapshot, context };
}
