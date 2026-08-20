import { OFFER_CHECK_BY_ID } from '../data/offerCheckDefinitions';
import type { BridgeState, NextAction } from '../types';
import { daysUntil, pluralize } from './format';
import { confirmationItems, internshipProgress, profileProgress, worksheetProgress } from './progress';

/**
 * One next action, chosen by an ordered rule set. The order is the product:
 * it encodes what actually blocks what, so the student never has to sequence
 * the process themselves.
 */
export function getNextAction(state: BridgeState): NextAction {
  const profile = profileProgress(state);
  const internship = internshipProgress(state);
  const worksheet = worksheetProgress(state.worksheet);
  const analysis = state.offerLetter.analysis;

  if (!profile.isComplete) {
    return {
      id: 'complete-profile',
      title: 'Complete your student profile',
      description: `${pluralize(profile.total - profile.completed, 'field')} left. This is what makes the rest of Bridge specific to you.`,
      tone: 'action',
      why: 'Your program and enrollment history shape which CPT rules apply to you.',
      cta: { label: 'Finish profile', to: '/profile' },
    };
  }

  if (state.internship.offerLetterReceived === 'no') {
    return {
      id: 'request-offer-letter',
      title: 'Ask your employer for a written offer letter',
      description:
        'A verbal or emailed “congratulations” is not enough. You need a dated letter with your role, hours, duties, and work address.',
      tone: 'action',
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
      why: 'These details feed your pathway, your offer letter check, and your worksheet.',
      cta: { label: 'Add details', to: '/internship' },
    };
  }

  if (!analysis) {
    return {
      id: 'check-offer-letter',
      title: 'Check your offer letter',
      description:
        'Paste it in and Bridge will tell you whether the six details a CPT request depends on are actually in there.',
      tone: 'action',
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
      why: first.whyItMatters,
      cta: { label: 'See all gaps', to: '/offer-letter' },
    };
  }

  if (!state.reviewedRequirements) {
    return {
      id: 'review-requirements',
      title: 'Review what CPT actually requires',
      description:
        'Six things to understand before you request anything, in plain language. About two minutes.',
      tone: 'action',
      why: 'Students most often lose time by misunderstanding timing and eligibility, not by filling forms wrong.',
      cta: { label: 'Review requirements', to: '/pathway#requirements' },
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
      why: 'Walking into your adviser meeting with these answers ready is what turns weeks into days.',
      cta: { label: 'Open worksheet', to: '/cpt-prep' },
    };
  }

  const unconfirmed = confirmationItems(state).filter((item) => !item.answered);
  if (unconfirmed.length > 0) {
    return {
      id: 'confirm-with-cornell',
      title: `Bring ${pluralize(unconfirmed.length, 'open question')} to your adviser`,
      description: `Starting with: ${unconfirmed[0].label}`,
      tone: 'waiting',
      why: 'These are the items only Cornell can answer. Asking them together saves a round trip.',
      cta: { label: 'See the list', to: '/dashboard' },
    };
  }

  const days = state.internship.startDate ? daysUntil(state.internship.startDate) : null;
  return {
    id: 'submit-to-cornell',
    title: 'Submit your official request through Cornell',
    description:
      days !== null && days > 0
        ? `Your preparation is complete. Your internship starts in ${pluralize(days, 'day')} — submit through Cornell’s official system now.`
        : 'Your preparation is complete. Submit through Cornell’s official system and keep a copy of everything.',
    tone: 'done',
    why: 'Bridge does not submit anything. The official request has to go through Cornell directly.',
    cta: { label: 'Review your summary', to: '/dashboard' },
  };
}
