import { OFFER_CHECK_BY_ID, inSentence } from '../../data/offerCheckDefinitions';
import type { BridgeState } from '../../types';
import { formatDateLong, pluralize } from '../../utils/format';
import { buildConsistencyNotes } from '../../utils/offerLetterAnalyzer';
import type {
  DashboardItem,
  NextAction,
  PathwayStage,
  ProgressReading,
  StageStatus,
  WorkflowEngine,
} from '../types';
import { CPT_STAGES } from './definition';
import { applyByDate, timingFindings } from './timing';
import {
  confirmationItems,
  internshipProgress,
  profileProgress,
  worksheetProgress,
} from './progress';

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
  const analysis = state.cpt.offerLetter.analysis;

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

  const findings = timingFindings(state);
  const wrongStatus = findings.find((finding) => finding.id === 'status');
  if (wrongStatus) {
    return {
      id: 'check-status',
      title: 'Ask International Services which authorization fits you',
      description: wrongStatus.detail,
      tone: 'waiting',
      trust: 'authority-confirms',
      authorityId: 'cornell-iss',
      why: 'This journey is written for F-1 students. Following it with a different status could send you to the wrong form.',
      cta: { label: 'Check my profile', to: '/profile' },
    };
  }

  if (state.cpt.request === 'approved') {
    return {
      id: 'check-i20',
      title: 'Check your new I-20 before your first day',
      description:
        'Make sure the employer, address, dates and part-time or full-time setting match your offer letter. Then sign and date it.',
      tone: 'done',
      trust: 'student-provided',
      authorityId: 'cornell-iss',
      why: 'You can only work between the two dates printed on it. If you need longer, tell International Services at least two weeks before it ends.',
      cta: { label: 'Update my status', to: '/cpt-prep#submit' },
    };
  }

  if (state.cpt.request === 'submitted') {
    return {
      id: 'wait-for-review',
      title: 'Wait for your CPT I-20 before you start work',
      description:
        'Your adviser confirms your eligibility, then an immigration adviser decides. Cornell says this takes about three weeks.',
      tone: 'waiting',
      trust: 'authority-confirms',
      authorityId: 'cornell-iss',
      why: 'Approval can’t be backdated, so even one day of work before it arrives is a serious problem.',
      cta: { label: 'I have my new I-20', to: '/cpt-prep#submit' },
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

  const startPassed = findings.find((finding) => finding.id === 'start-passed');
  if (startPassed) {
    return {
      id: 'start-passed',
      title: 'Ask your employer for a later start date',
      description: startPassed.detail,
      tone: 'action',
      trust: 'bridge-checked',
      authorityId: 'employer',
      why: 'Working before your CPT I-20 arrives can end your F-1 status.',
      cta: { label: 'Change my dates', to: '/internship' },
    };
  }

  if (!analysis) {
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
      title: `Ask your employer to add the ${first.askLabel ?? inSentence(first.label)}`,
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
        'Seven things to know before you request anything. It takes about two minutes.',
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

  if (!state.cpt.placementAgreementSigned) {
    return {
      id: 'placement-agreement',
      title: 'Get your CPT placement agreement signed',
      description:
        'You fill in the first section, then it needs signatures from your employer, your adviser and you. Allow time for all three.',
      tone: 'action',
      trust: 'student-provided',
      authorityId: 'cornell-iss',
      why: 'Cornell has required this form since fall 2026, and the request can’t be sent without it.',
      cta: { label: 'See what to send', to: '/cpt-prep#submit' },
    };
  }

  const applyBy = applyByDate(state);
  const late = findings.some((finding) => finding.id === 'late');
  return {
    id: 'submit-to-cornell',
    title: 'Send your request in myStatus',
    description:
      applyBy && !late
        ? `Everything is ready. Upload your offer letter and placement agreement by ${formatDateLong(applyBy)}, three business weeks before you start.`
        : 'Everything is ready. Upload your offer letter and placement agreement today, because your start date is less than three weeks away.',
    tone: 'action',
    trust: 'authority-confirms',
    authorityId: 'cornell-iss',
    why: 'Bridge never sends anything for you. The official request goes through Cornell’s own system.',
    cta: { label: 'See what to send', to: '/cpt-prep#submit' },
  };
}

/* --------------------------------- Pathway -------------------------------- */

function buildPathway(state: BridgeState): PathwayStage[] {
  const internship = internshipProgress(state);
  const worksheet = worksheetProgress(state.cpt.worksheet);
  const analysis = state.cpt.offerLetter.analysis;
  const { offerLetterReceived, role, employer, startDate } = state.cpt.internship;
  const { request, placementAgreementSigned } = state.cpt;
  const sent = request !== 'preparing';
  const approved = request === 'approved';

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
        detail: 'Seven things to know before you request anything. It takes about two minutes.',
        action: { label: 'Review requirements', to: '/pathway#understand' },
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
      .map((check) => inSentence(OFFER_CHECK_BY_ID[check.id].label));
    outcomes['check-offer-letter'] = {
      status: 'needs-attention',
      detail: `${analysis.score}% ready. Still to fix: ${gaps.join(', ')}.`,
      action: { label: 'See what to fix', to: '/offer-letter' },
    };
  } else {
    outcomes['check-offer-letter'] = {
      status: 'complete',
      detail: `${analysis.score}% ready, with every item found.`,
      action: { label: 'Review result', to: '/offer-letter' },
    };
  }

  /* 4 — Prepare university request */
  outcomes['prepare-request'] = sent
    ? { status: 'complete', detail: 'You told Bridge you have sent your request.' }
    : worksheet.isComplete
    ? {
        status: placementAgreementSigned ? 'complete' : 'current',
        detail: placementAgreementSigned
          ? 'Your answers and placement agreement are ready to send.'
          : 'Your answers are ready. The placement agreement still needs its signatures.',
        action: { label: 'See what to send', to: '/cpt-prep#submit' },
      }
    : {
        status: worksheet.completed > 0 ? 'current' : 'upcoming',
        detail: `${worksheet.completed} of ${worksheet.total} required questions answered.`,
        action: { label: 'Open worksheet', to: '/cpt-prep' },
      };

  /* 5 to 7: Cornell's stages. They only complete when the student says so. */
  const reported = 'You told Bridge this is done.';
  outcomes['academic-review'] = approved
    ? { status: 'complete', detail: reported }
    : {
        status: 'upcoming',
        detail: sent
          ? 'Your request is with your adviser.'
          : 'Starts when you send your request in myStatus.',
      };
  outcomes['iss-review'] = approved
    ? { status: 'complete', detail: reported }
    : {
        status: 'upcoming',
        detail: 'An immigration adviser makes the decision. Cornell says to allow about three weeks in total.',
      };
  outcomes['authorization'] = approved
    ? { status: 'complete', detail: 'You told Bridge you have your new I-20.' }
    : {
        status: 'upcoming',
        detail: 'If you’re approved, check the employer and dates, then sign and date it.',
      };

  /* 8: Begin internship */
  outcomes['begin-internship'] = {
    status: 'upcoming',
    detail: approved
      ? 'You can work from the first date on your I-20 to the last, and not a day outside it.'
      : startDate
        ? `Your offer says ${formatDateLong(startDate)}. You can’t start until your CPT I-20 has arrived.`
        : 'You can’t start until your CPT I-20 has arrived.',
  };

  const stages: PathwayStage[] = CPT_STAGES.map((definition) => ({
    ...definition,
    ...outcomes[definition.id],
  }));

  return markCurrent(stages, stageForAction(getNextAction(state).id));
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
    'check-status': 'review-requirements',
    'start-passed': 'offer-received',
    'placement-agreement': 'prepare-request',
    'submit-to-cornell': 'prepare-request',
    'wait-for-review': 'academic-review',
    'check-i20': 'begin-internship',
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
  // Only the student's own stages: Cornell's decisions are not their progress.
  const own = stages.filter((stage) => !stage.requiresAuthorityDecision);
  const done = own.filter((stage) => stage.status === 'complete').length;
  return {
    completed: done,
    total: own.length,
    label: `${done} of ${own.length} steps you control`,
  };
}

function blockers(state: BridgeState): DashboardItem[] {
  const items: DashboardItem[] = timingFindings(state).map(({ label, detail, authorityId }) => ({
    label,
    detail,
    authorityId,
  }));
  if (state.cpt.request !== 'preparing') return items;

  const internship = internshipProgress(state);
  const analysis = state.cpt.offerLetter.analysis;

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

  if (analysis && !state.cpt.offerLetter.usedDemoLetter) {
    for (const note of buildConsistencyNotes(state.cpt.offerLetter.text, state.cpt.internship)) {
      items.push({ label: 'Your letter and your details don’t match', detail: note });
    }
  }

  for (const check of analysis?.checks ?? []) {
    if (check.status === 'present') continue;
    const definition = OFFER_CHECK_BY_ID[check.id];
    items.push({
      label: `Offer letter: ${inSentence(definition.label)} ${check.status}`,
      detail: definition.howToFix,
      authorityId: 'employer',
    });
  }

  return items;
}

function checked(state: BridgeState): DashboardItem[] {
  const items: DashboardItem[] = [];
  const analysis = state.cpt.offerLetter.analysis;

  if (analysis) {
    items.push({
      label: `Offer letter: ${analysis.presentCount} of ${analysis.checks.length} details found`,
      detail: `Bridge read your letter and scored it ${analysis.score}% ready. This is a completeness check, not an eligibility decision.`,
    });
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
