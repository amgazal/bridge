import { PATHWAY_STAGES } from '../data/pathwayStages';
import { OFFER_CHECK_BY_ID } from '../data/offerCheckDefinitions';
import type { BridgeState, PathwayStage, StageStatus } from '../types';
import { formatDateLong, pluralize } from './format';
import { getNextAction } from './nextAction';
import { internshipProgress, worksheetProgress } from './progress';

interface StageOutcome {
  status: StageStatus;
  detail: string;
  action?: { label: string; to: string };
}

/**
 * Derives the live journey from state. The first four stages respond to what
 * the student has done; the Cornell stages stay `upcoming` because Bridge has
 * no visibility into — and no say in — them.
 */
export function buildPathway(state: BridgeState): PathwayStage[] {
  const internship = internshipProgress(state);
  const worksheet = worksheetProgress(state.worksheet);
  const analysis = state.offerLetter.analysis;

  const outcomes: Record<string, StageOutcome> = {};

  /* 1 — Offer received */
  if (internship.isComplete && state.internship.offerLetterReceived === 'yes') {
    outcomes['offer-received'] = {
      status: 'complete',
      detail: `${state.internship.role} at ${state.internship.employer}.`,
    };
  } else if (state.internship.offerLetterReceived === 'no') {
    outcomes['offer-received'] = {
      status: 'needs-attention',
      detail: 'You do not have a written offer letter yet. Nothing else can move until you do.',
      action: { label: 'Update internship details', to: '/internship' },
    };
  } else {
    outcomes['offer-received'] = {
      status: 'current',
      detail: internship.isComplete
        ? 'Confirm whether you have a written offer letter.'
        : `${pluralize(internship.total - internship.completed, 'detail')} still needed.`,
      action: { label: 'Add internship details', to: '/internship' },
    };
  }

  /* 2 — Review CPT requirements */
  outcomes['review-requirements'] = state.reviewedRequirements
    ? { status: 'complete', detail: 'You have read through what CPT requires.' }
    : {
        status: 'upcoming',
        detail: 'Six things to understand before you request anything. Takes about two minutes.',
        action: { label: 'Review requirements', to: '/pathway#requirements' },
      };

  /* 3 — Check offer letter */
  if (!analysis) {
    outcomes['check-offer-letter'] = {
      status: 'upcoming',
      detail: 'Paste your letter to see whether it contains everything Cornell will look for.',
      action: { label: 'Check offer letter', to: '/offer-letter' },
    };
  } else if (analysis.missingCount > 0 || analysis.unclearCount > 0) {
    const gaps = analysis.checks
      .filter((check) => check.status !== 'present')
      .map((check) => OFFER_CHECK_BY_ID[check.id].label.toLowerCase());
    outcomes['check-offer-letter'] = {
      status: 'needs-attention',
      detail: `${analysis.score}% ready — ${gaps.join(', ')} still ${gaps.length === 1 ? 'needs' : 'need'} attention.`,
      action: { label: 'See what to fix', to: '/offer-letter' },
    };
  } else {
    outcomes['check-offer-letter'] = {
      status: 'complete',
      detail: `${analysis.score}% ready — all six items found.`,
      action: { label: 'Review result', to: '/offer-letter' },
    };
  }

  /* 4 — Prepare university request */
  if (worksheet.isComplete) {
    outcomes['prepare-request'] = {
      status: 'complete',
      detail: 'Your preparation worksheet is filled in and ready to bring to Cornell.',
      action: { label: 'Review answers', to: '/cpt-prep' },
    };
  } else {
    outcomes['prepare-request'] = {
      status: worksheet.completed > 0 ? 'current' : 'upcoming',
      detail: `${worksheet.completed} of ${worksheet.total} questions answered.`,
      action: { label: 'Open worksheet', to: '/cpt-prep' },
    };
  }

  /* 5–7 — Cornell's stages. Bridge never marks these complete. */
  const readyToSubmit =
    worksheet.isComplete && internship.isComplete && analysis !== null && analysis.missingCount === 0;

  outcomes['academic-review'] = {
    status: 'upcoming',
    detail: readyToSubmit
      ? 'You are prepared for this conversation. Your adviser decides the outcome.'
      : 'Happens after you submit your request through Cornell.',
  };
  outcomes['iss-review'] = {
    status: 'upcoming',
    detail: 'Cornell’s international student services office reviews and decides. Bridge has no role here.',
  };
  outcomes['authorization'] = {
    status: 'upcoming',
    detail: 'Issued by Cornell if your request is approved. Check the dates on it carefully.',
  };

  /* 8 — Begin internship */
  outcomes['begin-internship'] = {
    status: 'upcoming',
    detail: state.internship.startDate
      ? `Your offer says ${formatDateLong(state.internship.startDate)}. Do not start before the authorized date.`
      : 'Start only on or after the date on your authorization.',
  };

  const stages: PathwayStage[] = PATHWAY_STAGES.map((definition) => ({
    ...definition,
    ...outcomes[definition.id],
  }));

  return markCurrent(stages, stageForAction(getNextAction(state).id));
}

/**
 * Which stage the student is standing in, derived from the single next action.
 * The two are deliberately driven by the same source so the journey and the
 * next-action card can never disagree.
 */
function stageForAction(actionId: string): string {
  if (actionId.startsWith('fix-offer-')) return 'check-offer-letter';

  const map: Record<string, string> = {
    'complete-profile': 'offer-received',
    'request-offer-letter': 'offer-received',
    'complete-internship': 'offer-received',
    'check-offer-letter': 'check-offer-letter',
    'review-requirements': 'review-requirements',
    'continue-worksheet': 'prepare-request',
    'confirm-with-cornell': 'prepare-request',
    'submit-to-cornell': 'academic-review',
  };

  return map[actionId] ?? 'offer-received';
}

/** Exactly one stage reads as "current" — unless it already needs attention. */
function markCurrent(stages: PathwayStage[], currentId: string): PathwayStage[] {
  return stages.map((stage) => {
    if (stage.id !== currentId) {
      return stage.status === 'current' ? { ...stage, status: 'upcoming' } : stage;
    }
    if (stage.status === 'needs-attention' || stage.status === 'complete') return stage;
    return { ...stage, status: 'current' };
  });
}
