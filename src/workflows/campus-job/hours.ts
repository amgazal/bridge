import { CAMPUS_JOB } from '../../rules/cornell';
import { pluralize } from '../../utils/format';

export type Period = 'term' | 'break';

export interface HoursResult {
  total: number;
  status: 'empty' | 'ok' | 'at-limit' | 'over' | 'break';
  message: string;
}

export function checkHours(hours: string[], period: Period): HoursResult {
  const total = hours.reduce((sum, value) => sum + (Number(value) || 0), 0);
  const limit = CAMPUS_JOB.termHours;
  if (total === 0) return { total, status: 'empty', message: 'Enter the hours for each campus job.' };
  if (period === 'break') {
    return {
      total,
      status: 'break',
      message: `${pluralize(total, 'hour')} a week is allowed during a break if you aren’t registered for classes. Drop to ${limit} or fewer before classes start again.`,
    };
  }
  if (total > limit) {
    return {
      total,
      status: 'over',
      message: `${pluralize(total, 'hour')} a week is ${total - limit} over the limit. Don’t agree to this schedule. If you’ve already worked a week like this, contact International Services now.`,
    };
  }
  if (total === limit) {
    return {
      total,
      status: 'at-limit',
      message: `${limit} hours is exactly the limit. Staying late once would put you over it.`,
    };
  }
  return {
    total,
    status: 'ok',
    message: `${pluralize(total, 'hour')} a week is under the limit, with ${limit - total} to spare.`,
  };
}
