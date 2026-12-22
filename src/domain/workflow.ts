import type {
  AdviserQuestion,
  AnalysisRevision,
  BridgeState,
  CptWorkflowState,
  InternshipInfo,
  OfferLetterAnalysis,
  WorksheetProgress,
} from '../types';
import { EMPTY_OFFER_LETTER } from '../state/initialState';
import { CPT_WORKSHEET_QUESTIONS } from '../workflows/cpt/worksheet';

/** Select an existing instance or attach a fresh one without copying another instance's progress. */
export function selectInstance(state: BridgeState, instance: CptWorkflowState): BridgeState {
  if (instance.ownerId !== state.profileId || instance.definitionId !== 'cpt') {
    throw new Error('Invalid workflow ownership or definition');
  }
  const all = [state.cpt, ...state.otherInstances];
  return {
    ...state,
    activeWorkflow: 'cpt',
    cpt: all.find((item) => item.instanceId === instance.instanceId) ?? instance,
    otherInstances: all.filter((item) => item.instanceId !== instance.instanceId),
  };
}

export function questionState(progress: WorksheetProgress, id: string): AdviserQuestion {
  const value = (progress.worksheet[id] ?? '').trim();
  const uncertain = /\b(?:not[ -]sure|unsure|don.t know|idk)\b/i.test(value);
  const response = !value ? 'unanswered' : uncertain ? 'uncertain' : 'answered';
  const followUp = progress.flaggedForAdviser.includes(id)
    ? 'flagged'
    : response === 'answered' && progress.resolvedQuestions.includes(id)
      ? 'resolved'
      : 'none';
  return { id, response, followUp };
}

export type QuestionEdit =
  { kind: 'answer'; value: string } | { kind: 'toggle-flag' } | { kind: 'resolve' };

export function editQuestion(
  cpt: CptWorkflowState,
  id: string,
  edit: QuestionEdit,
): CptWorkflowState {
  const question = CPT_WORKSHEET_QUESTIONS.find((q) => q.id === id);
  if (!question) return cpt;
  const { response, followUp } = questionState(cpt, id);
  const unresolved = cpt.resolvedQuestions.filter((key) => key !== id);
  const unflagged = cpt.flaggedForAdviser.filter((key) => key !== id);
  if (edit.kind === 'answer') {
    if (edit.value === cpt.worksheet[id]) return cpt;
    if (edit.value && question.options && !question.options.some((o) => o.value === edit.value))
      return cpt;
    return {
      ...cpt,
      worksheet: { ...cpt.worksheet, [id]: edit.value },
      resolvedQuestions: unresolved,
    };
  }
  if (edit.kind === 'resolve') {
    if (response !== 'answered' || followUp !== 'flagged') return cpt;
    return { ...cpt, flaggedForAdviser: unflagged, resolvedQuestions: [...unresolved, id] };
  }
  return {
    ...cpt,
    resolvedQuestions: unresolved,
    flaggedForAdviser: followUp === 'flagged' ? unflagged : [...unflagged, id],
  };
}

export function sameRevision(a: AnalysisRevision, b: AnalysisRevision) {
  return a.documentRevision === b.documentRevision && a.inputRevision === b.inputRevision;
}

export function currentAnalysis(cpt: CptWorkflowState): OfferLetterAnalysis | null {
  return sameRevision(cpt, cpt.offerLetter) ? cpt.offerLetter.analysis : null;
}

export function changeDocument(cpt: CptWorkflowState): CptWorkflowState {
  return {
    ...cpt,
    documentRevision: cpt.documentRevision + 1,
    offerLetter: { ...EMPTY_OFFER_LETTER },
  };
}

export function changeInternship(
  cpt: CptWorkflowState,
  internship: InternshipInfo,
): CptWorkflowState {
  const changed = (Object.keys(internship) as (keyof InternshipInfo)[]).some(
    (key) => internship[key] !== cpt.internship[key],
  );
  return changed
    ? {
        ...cpt,
        internship: { ...internship },
        inputRevision: cpt.inputRevision + 1,
        offerLetter: { ...EMPTY_OFFER_LETTER },
      }
    : cpt;
}
