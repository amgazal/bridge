import { questionState } from '../../domain/workflow';
import type { BridgeState, GuidedAnswers, ProgressSummary } from '../../types';
import { validateInternship, validateProfile } from '../../utils/validation';
import { CPT_REQUIRED_QUESTION_IDS, CPT_WORKSHEET_QUESTIONS } from './worksheet';

export function supportsPilot(profile: BridgeState['profile']) {
  return (
    /^cornell(?:\s+university)?$/i.test(profile.university.trim()) &&
    profile.immigrationStatus === 'F-1'
  );
}

const PROFILE_LABELS: Record<string, string> = {
  university: 'University',
  immigrationStatus: 'Immigration status',
  degreeLevel: 'Degree level',
  major: 'Major',
  academicYear: 'Academic year',
  fullTimeSemestersCompleted: 'Full-time semesters completed',
  expectedGraduation: 'Expected graduation',
};

const INTERNSHIP_LABELS: Record<string, string> = {
  employer: 'Employer',
  role: 'Role',
  addressStreet: 'Street address',
  addressCity: 'City',
  addressState: 'State',
  addressZip: 'ZIP code',
  startDate: 'Start date',
  endDate: 'End date',
  hoursPerWeek: 'Hours per week',
  roleDescription: 'Role description',
  offerLetterReceived: 'Offer letter received',
};

function summarize(
  errorKeys: string[],
  labels: Record<string, string>,
  total: number,
): ProgressSummary {
  return {
    completed: total - errorKeys.length,
    total,
    isComplete: errorKeys.length === 0,
    missingLabels: errorKeys.map((key) => labels[key] ?? key),
  };
}

export function profileProgress(state: BridgeState): ProgressSummary {
  const errors = validateProfile(state.profile);
  return summarize(Object.keys(errors), PROFILE_LABELS, Object.keys(PROFILE_LABELS).length);
}

export function internshipProgress(state: BridgeState): ProgressSummary {
  const errors = validateInternship(state.cpt.internship);
  return summarize(Object.keys(errors), INTERNSHIP_LABELS, Object.keys(INTERNSHIP_LABELS).length);
}

export function worksheetProgress(answers: GuidedAnswers): ProgressSummary {
  const missing = CPT_REQUIRED_QUESTION_IDS.filter((id) => !(answers[id] ?? '').trim());
  const labelFor = (id: string) =>
    CPT_WORKSHEET_QUESTIONS.find((question) => question.id === id)?.label ?? id;

  return {
    completed: CPT_REQUIRED_QUESTION_IDS.length - missing.length,
    total: CPT_REQUIRED_QUESTION_IDS.length,
    isComplete: missing.length === 0,
    missingLabels: missing.map(labelFor),
  };
}

/** Worksheet items an authority must settle, plus anything the student flagged. */
export function confirmationItems(state: BridgeState): {
  id: string;
  label: string;
  reason: string;
  answered: boolean;
}[] {
  return CPT_WORKSHEET_QUESTIONS.filter(
    (question) =>
      question.needsAuthorityConfirmation ||
      state.cpt.flaggedForAdviser.includes(question.id) ||
      questionState(state.cpt, question.id).response === 'uncertain',
  ).map((question) => {
    const { response, followUp } = questionState(state.cpt, question.id);
    const flagged = followUp === 'flagged';
    let reason =
      question.guidance.authorityConfirmation ?? 'You flagged this to raise with Cornell.';
    if (flagged) reason = 'You flagged this to raise with your adviser.';
    else if (followUp === 'resolved')
      reason = 'You marked this discussion as resolved. This does not record an official decision.';
    else if (response === 'uncertain')
      reason = 'You answered “not sure” — Cornell can confirm this from your record.';
    else if (response === 'unanswered') reason = 'Not answered yet. Cornell confirms this item.';

    return {
      id: question.id,
      label: question.label,
      reason,
      answered: response === 'answered' && !flagged,
    };
  });
}

/** Every date the student supplied, surfaced in one place. */
export function suppliedDates(state: BridgeState): { label: string; value: string }[] {
  const dates: { label: string; value: string }[] = [];
  if (state.cpt.internship.startDate)
    dates.push({ label: 'Internship start', value: state.cpt.internship.startDate });
  if (state.cpt.internship.endDate)
    dates.push({ label: 'Internship end', value: state.cpt.internship.endDate });
  if (state.profile.expectedGraduation)
    dates.push({ label: 'Expected graduation', value: state.profile.expectedGraduation });
  return dates;
}
