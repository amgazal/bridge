import { CPT, LINKS } from '../../rules/cornell';
import type { BridgeState } from '../../types';
import { daysBetween, overlapsSemester, subtractBusinessDays, toIso } from '../../utils/dates';
import { formatDateLong, parseIsoDate } from '../../utils/format';

export interface TimingFinding {
  id: string;
  label: string;
  detail: string;
  authorityId: string;
  url: string;
}

/** The last day to send Cornell the request, or null without a start date. */
export function applyByDate(state: BridgeState): string | null {
  const start = state.cpt.internship.startDate;
  return parseIsoDate(start) ? subtractBusinessDays(start, CPT.leadBusinessDays) : null;
}

/**
 * Compares what the student entered with Cornell's published rules. Each
 * finding is something to ask about. None of them is a decision.
 */
export function timingFindings(state: BridgeState, today = toIso(new Date())): TimingFinding[] {
  const findings: TimingFinding[] = [];
  const { startDate, endDate, hoursPerWeek } = state.cpt.internship;
  const { immigrationStatus, fullTimeSemestersCompleted, expectedGraduation } = state.profile;
  const add = (id: string, label: string, detail: string) =>
    findings.push({ id, label, detail, authorityId: 'cornell-iss', url: LINKS.cpt });

  if (immigrationStatus && immigrationStatus !== 'F-1') {
    add(
      'status',
      'CPT is only for F-1 students',
      immigrationStatus === 'J-1'
        ? 'J-1 students use a different authorization, called Academic Training. Ask International Services which steps apply to you before you go further here.'
        : 'Ask International Services which work authorization fits your status before you go further here.',
    );
  }

  if (fullTimeSemestersCompleted && Number(fullTimeSemestersCompleted) < CPT.fullTimeSemesters) {
    add(
      'semesters',
      'You may not have enough full-time semesters yet',
      'Cornell asks for two full-time semesters before you apply. There are exceptions for some graduate programs and transfer students, so ask if you think one fits you.',
    );
  }

  const hasDates = parseIsoDate(startDate) && parseIsoDate(endDate);
  const fullTime = Number(hoursPerWeek) > CPT.termHours;

  const submitted = state.cpt.request !== 'preparing';
  if (parseIsoDate(startDate) && state.cpt.request !== 'approved') {
    const applyBy = subtractBusinessDays(startDate, CPT.leadBusinessDays);
    if (startDate <= today) {
      add(
        'start-passed',
        'Your start date has arrived',
        'You can’t work until you have your new CPT I-20, and Cornell can’t backdate it. Ask your employer to move the start date.',
      );
    } else if (applyBy < today && !submitted) {
      add(
        'late',
        'Your start date is less than three weeks away',
        `Cornell asks for the request at least three business weeks before you start. For ${formatDateLong(startDate)} that was ${formatDateLong(applyBy)}. Apply now, and ask your employer whether the start date can move.`,
      );
    }
  }

  if (hasDates && fullTime && overlapsSemester(startDate, endDate)) {
    add(
      'term-hours',
      `${hoursPerWeek} hours a week overlaps with a semester`,
      'While classes are in session, CPT is limited to 20 hours a week. Going over that normally needs a leave of absence for a required internship. Ask before you agree to this schedule.',
    );
  }

  if (hasDates && fullTime && daysBetween(startDate, endDate) + 1 >= CPT.fullTimeDaysThatEndOpt) {
    add(
      'opt',
      'A year of full-time CPT ends your OPT',
      'Twelve months or more of full-time CPT means you can’t use OPT after you graduate. Talk this through with International Services first.',
    );
  }

  if (parseIsoDate(endDate) && parseIsoDate(expectedGraduation) && endDate > expectedGraduation) {
    add(
      'graduation',
      'The internship ends after you graduate',
      'CPT has to end before you finish your degree. Work after that uses OPT, which has its own application and deadlines.',
    );
  }

  return findings;
}
