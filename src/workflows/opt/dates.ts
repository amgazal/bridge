import { OPT } from '../../rules/cornell';
import { addDays, daysBetween } from '../../utils/dates';
import { formatDateLong, pluralize } from '../../utils/format';

export interface OptDates {
  opens: string;
  closes: string;
  earliestStart: string;
  latestStart: string;
}

export function optDates(programEnd: string, i20Issued: string | null): OptDates {
  const byProgram = addDays(programEnd, OPT.latestDaysAfterEnd);
  const byI20 = i20Issued ? addDays(i20Issued, OPT.daysAfterRecommendation) : byProgram;
  return {
    opens: addDays(programEnd, -OPT.earliestDaysBeforeEnd),
    closes: byI20 < byProgram ? byI20 : byProgram,
    earliestStart: addDays(programEnd, 1),
    latestStart: addDays(programEnd, OPT.latestDaysAfterEnd),
  };
}

export function optStatus(dates: OptDates, today: string): string {
  if (today < dates.opens) {
    return `You can apply from ${formatDateLong(dates.opens)}, in ${pluralize(daysBetween(today, dates.opens), 'day')}.`;
  }
  if (today > dates.closes) {
    return `This window closed on ${formatDateLong(dates.closes)}. Contact International Services today.`;
  }
  const left = daysBetween(today, dates.closes);
  return left === 0
    ? 'Today is the last day USCIS can receive your application.'
    : `You can apply now. ${pluralize(left, 'day')} left.`;
}
