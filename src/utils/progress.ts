import { REQUIRED_WORKSHEET_IDS, WORKSHEET_QUESTIONS } from '../data/worksheet';
import type { BridgeState, ProgressSummary, WorksheetAnswers } from '../types';
import { validateInternship, validateProfile } from './validation';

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
  const errors = validateInternship(state.internship);
  return summarize(Object.keys(errors), INTERNSHIP_LABELS, Object.keys(INTERNSHIP_LABELS).length);
}

export function worksheetProgress(answers: WorksheetAnswers): ProgressSummary {
  const missing = REQUIRED_WORKSHEET_IDS.filter((id) => !(answers[id] ?? '').trim());
  const labelFor = (id: string) =>
    WORKSHEET_QUESTIONS.find((question) => question.id === id)?.label ?? id;

  return {
    completed: REQUIRED_WORKSHEET_IDS.length - missing.length,
    total: REQUIRED_WORKSHEET_IDS.length,
    isComplete: missing.length === 0,
    missingLabels: missing.map(labelFor),
  };
}

/** Worksheet answers the student explicitly flagged, plus anything left unsure. */
export function confirmationItems(state: BridgeState): {
  id: string;
  label: string;
  reason: string;
  answered: boolean;
}[] {
  return WORKSHEET_QUESTIONS.filter(
    (question) =>
      question.needsUniversityConfirmation || state.flaggedForAdviser.includes(question.id),
  ).map((question) => {
    const answer = (state.worksheet[question.id] ?? '').trim();
    const unsure = /not sure|unsure|don.t know|idk/i.test(answer);
    const flagged = state.flaggedForAdviser.includes(question.id);

    let reason = question.guidance.cornellConfirmation ?? 'You flagged this to raise with Cornell.';
    if (flagged) reason = 'You flagged this to raise with your adviser.';
    else if (unsure) reason = 'You answered “not sure” — Cornell can confirm this from your record.';
    else if (!answer) reason = 'Not answered yet. Cornell confirms this item.';

    return { id: question.id, label: question.label, reason, answered: Boolean(answer) };
  });
}

/** Every date the student supplied, surfaced in one place on the dashboard. */
export function suppliedDates(state: BridgeState): { label: string; value: string }[] {
  const dates: { label: string; value: string }[] = [];
  if (state.internship.startDate)
    dates.push({ label: 'Internship start', value: state.internship.startDate });
  if (state.internship.endDate)
    dates.push({ label: 'Internship end', value: state.internship.endDate });
  if (state.profile.expectedGraduation)
    dates.push({ label: 'Expected graduation', value: state.profile.expectedGraduation });
  return dates;
}

export function hasCriticalOfferGaps(state: BridgeState): boolean {
  const analysis = state.offerLetter.analysis;
  if (!analysis) return false;
  return analysis.missingCount > 0 || analysis.unclearCount > 0;
}
