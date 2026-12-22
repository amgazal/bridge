import { currentAnalysis } from '../../domain/workflow';
import { OFFER_CHECK_BY_ID } from '../../data/offerCheckDefinitions';
import type { BridgeState, OfferLetterAnalysis } from '../../types';
import { daysUntil, formatDateLong, pluralize } from '../../utils/format';
import type {
  DashboardItem,
  NextAction,
  PathwayStage,
  ProgressReading,
  StageStatus,
  WorkflowEngine,
} from '../types';
import { CPT_STAGES } from './definition';
import {
  confirmationItems,
  supportsPilot,
  internshipProgress,
  profileProgress,
  worksheetProgress,
} from './progress';

// Older checks could record a mismatch without identifying the affected item.
function needsRecheck(analysis: OfferLetterAnalysis) {
  return analysis.consistencyNotes.length > 0 && analysis.presentCount === analysis.checks.length;
}

interface StageOutcome {
  status: StageStatus;
  detail: string;
  action?: { label: string; to: string };
}

/* ------------------------------- Next action ------------------------------ */

/**
 * One next action, chosen by an ordered rule set. The order is the product: it
 * encodes what actually blocks what, so the student never has to sequence the
 * process themselves.
 */
function getNextAction(state: BridgeState): NextAction {
  const profile = profileProgress(state);
  const internship = internshipProgress(state);
  const worksheet = worksheetProgress(state.cpt.worksheet);
  const analysis = currentAnalysis(state.cpt);

  if (!profile.isComplete) {
    return {
      id: 'complete-profile',
      title: 'Complete your student profile',
      description: `${pluralize(profile.total - profile.completed, 'field')} left. This is what makes the rest of Bridge specific to you.`,
      tone: 'action',
      trust: 'student-provided',
      why: 'Your program and enrollment history shape which CPT rules apply to you.',
      cta: { label: 'Finish profile', to: '/profile' },
    };
  }

  if (!supportsPilot(state.profile)) {
    return {
      id: 'unsupported-profile',
      title: 'This pilot covers Cornell F-1 students only',
      description: 'Ask your own university adviser about your next steps.',
      tone: 'waiting',
      trust: 'student-provided',
      why: 'Bridge has no personalized guidance for this profile.',
      cta: { label: 'Review profile', to: '/profile' },
    };
  }

  if (state.cpt.internship.offerLetterReceived === 'no') {
    return {
      id: 'request-offer-letter',
      title: 'Ask your employer for a written offer letter',
      description:
        'A verbal or emailed “congratulations” is not enough. You need a dated letter with your role, hours, duties, and work address.',
      tone: 'action',
      trust: 'student-provided',
      authorityId: 'employer',
      why: 'Every later step is built from what the letter says. Nothing can be prepared without it.',
      cta: { label: 'Update internship details', to: '/internship' },
    };
  }

  if (!internship.isComplete) {
    return {
      id: 'complete-internship',
      title: 'Add your internship details',
      description: `${internship.missingLabels.slice(0, 3).join(', ')}${internship.missingLabels.length > 3 ? ', and more' : ''} still needed.`,
      tone: 'action',
      trust: 'student-provided',
      why: 'These details feed your pathway, your offer letter check, and your worksheet.',
      cta: { label: 'Add details', to: '/internship' },
    };
  }

  if (!analysis || needsRecheck(analysis)) {
    return {
      id: 'check-offer-letter',
      title: 'Check your offer letter',
      description:
        'Paste it in and Bridge will tell you whether the details a CPT request depends on are actually in there.',
      tone: 'action',
      trust: 'bridge-checked',
      why: 'Missing details found now cost you an email. Found later, they cost you weeks.',
      cta: { label: 'Check offer letter', to: '/offer-letter' },
    };
  }

  const gaps = analysis.checks.filter((check) => check.status !== 'present');
  if (gaps.length > 0) {
    const first = OFFER_CHECK_BY_ID[gaps[0].id];
    const rest = gaps.length - 1;
    return {
      id: `fix-offer-${gaps[0].id}`,
      title: `Ask your employer to add the ${first.askLabel ?? first.label.toLowerCase()}`,
      description: `${first.howToFix}${rest > 0 ? ` There ${rest === 1 ? 'is' : 'are'} ${rest} other ${rest === 1 ? 'item' : 'items'} to raise in the same email.` : ''}`,
      tone: 'action',
      trust: 'bridge-checked',
      authorityId: 'employer',
      why: first.whyItMatters,
      cta: { label: 'See all gaps', to: '/offer-letter' },
    };
  }

  if (!state.cpt.reviewedRequirements) {
    return {
      id: 'review-requirements',
      title: 'Review what CPT actually requires',
      description:
        'Six things to understand before you request anything, in plain language. About two minutes.',
      tone: 'action',
      trust: 'student-provided',
      why: 'Students most often lose time by misunderstanding timing and eligibility, not by filling forms wrong.',
      cta: { label: 'Review requirements', to: '/pathway#understand' },
    };
  }

  if (!worksheet.isComplete) {
    const remaining = worksheet.total - worksheet.completed;
    return {
      id: 'continue-worksheet',
      title:
        worksheet.completed === 0
          ? 'Start your CPT preparation worksheet'
          : `Answer your last ${pluralize(remaining, 'question')}`,
      description:
        worksheet.completed === 0
          ? 'Bridge has already prefilled several answers from what you have entered.'
          : `Next up: ${worksheet.missingLabels[0]}`,
      tone: 'action',
      trust: 'student-provided',
      why: 'Walking into your adviser meeting with these answers ready is what turns weeks into days.',
      cta: { label: 'Open worksheet', to: '/cpt-prep' },
    };
  }

  const unconfirmed = confirmationItems(state).filter((item) => !item.answered);
  if (unconfirmed.length > 0) {
    return {
      id: 'confirm-with-authority',
      title: `Bring ${pluralize(unconfirmed.length, 'open question')} to your adviser`,
      description: `Starting with: ${unconfirmed[0].label}`,
      tone: 'waiting',
      trust: 'authority-confirms',
      authorityId: 'adviser',
      why: 'These are the items only Cornell can answer. Asking them together saves a round trip.',
      cta: { label: 'See the list', to: '/dashboard' },
    };
  }

  const days = state.cpt.internship.startDate ? daysUntil(state.cpt.internship.startDate) : null;
  return {
    id: 'submit-to-cornell',
    title: 'Submit your official request through Cornell',
    description:
      days !== null && days > 0
        ? `Your preparation is complete. Your internship starts in ${pluralize(days, 'day')} — submit through Cornell’s official system now.`
        : 'Your preparation is complete. Submit through Cornell’s official system and keep a copy of everything.',
    tone: 'done',
    trust: 'authority-confirms',
    authorityId: 'cornell-iss',
    why: 'Bridge does not submit anything. The official request has to go through Cornell directly.',
    cta: { label: 'Review your summary', to: '/dashboard' },
  };
}

/* --------------------------------- Pathway -------------------------------- */

function buildPathway(state: BridgeState): PathwayStage[] {
  const internship = internshipProgress(state);
  const worksheet = worksheetProgress(state.cpt.worksheet);
  const analysis = currentAnalysis(state.cpt);
  const { offerLetterReceived, role, employer, startDate } = state.cpt.internship;

  const outcomes: Record<string, StageOutcome> = {};

  /* 1 — Offer received */
  if (internship.isComplete && offerLetterReceived === 'yes') {
    outcomes['offer-received'] = {
      status: 'complete',
      detail: `${role} at ${employer}.`,
    };
  } else if (offerLetterReceived === 'no') {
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
  outcomes['review-requirements'] = state.cpt.reviewedRequirements
    ? { status: 'complete', detail: 'You have read through what CPT requires.' }
    : {
        status: 'upcoming',
        detail: 'Six things to understand before you request anything. Takes about two minutes.',
        action: { label: 'Review requirements', to: '/pathway#understand' },
      };

  /* 3 — Check offer letter */
  if (!analysis || needsRecheck(analysis)) {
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
      detail: `${analysis.score}% ready — every item found.`,
      action: { label: 'Review result', to: '/offer-letter' },
    };
  }

  /* 4 — Prepare university request */
  outcomes['prepare-request'] = worksheet.isComplete
    ? {
        status: 'complete',
        detail: 'Your preparation worksheet is filled in and ready to bring to Cornell.',
        action: { label: 'Review answers', to: '/cpt-prep' },
      }
    : {
        status: worksheet.completed > 0 ? 'current' : 'upcoming',
        detail: `${worksheet.completed} of ${worksheet.total} required questions answered.`,
        action: { label: 'Open worksheet', to: '/cpt-prep' },
      };

  /* 5–7 — Cornell's stages. Bridge never marks these complete. */
  const next = getNextAction(state);
  const readyToSubmit = next.id === 'submit-to-cornell';

  outcomes['academic-review'] = {
    status: 'upcoming',
    detail: readyToSubmit
      ? 'You are prepared for this conversation. Your adviser decides the outcome.'
      : 'Happens after you submit your request through Cornell.',
  };
  outcomes['iss-review'] = {
    status: 'upcoming',
    detail:
      'Cornell’s international student services office reviews and decides. Bridge has no role here.',
  };
  outcomes['authorization'] = {
    status: 'upcoming',
    detail:
      'Cornell issues an updated I-20 if your request is approved. Check the employer and dates on it carefully.',
  };

  /* 8 — Begin internship */
  outcomes['begin-internship'] = {
    status: 'upcoming',
    detail: startDate
      ? `Your offer says ${formatDateLong(startDate)}. You cannot begin employment until the authorization and authorized start date are in place.`
      : 'You cannot begin employment until the authorization and authorized start date are in place.',
  };

  const stages: PathwayStage[] = CPT_STAGES.map((definition) => ({
    ...definition,
    ...outcomes[definition.id],
  }));

  return markCurrent(stages, stageForAction(next.id));
}

/**
 * Which stage the student is standing in, derived from the single next action.
 * Both come from the same source so the journey and the next-action card can
 * never disagree.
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
    // Preparation is done; the student is now in the adviser conversation.
    'confirm-with-authority': 'academic-review',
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

/* ------------------------------ Dashboard data ---------------------------- */

function progress(state: BridgeState): ProgressReading {
  const stages = buildPathway(state);
  const preparation = stages.filter(stage => stage.preparation);
  const preparable = preparation.length;
  const done = preparation.filter(stage => stage.status === 'complete').length;
  return {
    completed: done,
    total: preparable,
    label: `${done} of ${preparable} stages you control`,
  };
}

function blockers(state: BridgeState): DashboardItem[] {
  const items: DashboardItem[] = [];
  const internship = internshipProgress(state);
  const analysis = currentAnalysis(state.cpt);

  if (state.cpt.internship.offerLetterReceived === 'no') {
    items.push({
      label: 'No written offer letter yet',
      detail: 'Everything else in this journey is built from what the letter says.',
      authorityId: 'employer',
    });
  }

  if (!internship.isComplete && state.cpt.internship.offerLetterReceived !== 'no') {
    items.push({
      label: 'Internship details incomplete',
      detail: `Still needed: ${internship.missingLabels.slice(0, 3).join(', ')}.`,
    });
  }

  for (const check of analysis?.checks ?? []) {
    if (check.status === 'present') continue;
    const definition = OFFER_CHECK_BY_ID[check.id];
    items.push({
      label: `Offer letter: ${definition.label.toLowerCase()} ${check.status}`,
      detail: definition.howToFix,
      authorityId: 'employer',
    });
  }

  return items;
}

function checked(state: BridgeState): DashboardItem[] {
  const items: DashboardItem[] = [];
  const analysis = currentAnalysis(state.cpt);

  if (analysis) {
    items.push({
      label: `Offer letter — ${analysis.presentCount} of ${analysis.checks.length} details found`,
      detail: `Bridge read your letter and scored it ${analysis.score}% ready. This is a completeness check, not an eligibility decision.`,
    });
    for (const note of analysis.consistencyNotes) {
      items.push({ label: 'Mismatch with what you entered', detail: note });
    }
  }

  const internship = internshipProgress(state);
  if (internship.isComplete) {
    items.push({
      label: 'Internship details organized',
      detail:
        'Employer, work address, dates, and hours are stored and reused across your worksheet and pathway.',
    });
  }

  const hours = Number(state.cpt.internship.hoursPerWeek);
  if (!Number.isNaN(hours) && hours > 0) {
    items.push({
      label: `Categorized as ${hours > 20 ? 'full-time' : 'part-time'} training`,
      detail: `Based only on the ${hours} hours per week you entered. Cornell confirms the category that applies.`,
    });
  }

  return items;
}

function authorityItems(state: BridgeState): DashboardItem[] {
  return confirmationItems(state).map((item) => ({
    label: item.label,
    detail: item.reason,
    authorityId: item.id === 'semesters-completed' || item.id === 'prior-cpt' ? 'cornell-iss' : 'adviser',
  }));
}

export const cptEngine: WorkflowEngine = {
  buildPathway,
  getNextAction,
  progress,
  blockers,
  checked,
  authorityItems,
};
