import { addDays, toIso } from '../utils/dates';
import { formatDateLong } from '../utils/format';

export interface DemoDates {
  written: string;
  replyBy: string;
  start: string;
  end: string;
  graduation: string;
}

/**
 * The demo always starts on the first Monday of the next June that is at least
 * two months away, so it never shows an internship that has already happened.
 */
export function demoDates(today = new Date()): DemoDates {
  const firstMonday = (year: number) => {
    const date = new Date(year, 5, 1);
    while (date.getDay() !== 1) date.setDate(date.getDate() + 1);
    return date;
  };
  let start = firstMonday(today.getFullYear());
  if (start.getTime() - today.getTime() < 60 * 86_400_000) start = firstMonday(today.getFullYear() + 1);
  const first = toIso(start);
  return {
    written: addDays(first, -62),
    replyBy: addDays(first, -48),
    start: first,
    end: addDays(first, 67),
    graduation: `${start.getFullYear() + 1}-05-20`,
  };
}

/**
 * Demo letter used by the "Try demo offer letter" button.
 *
 * It is deliberately complete except for one thing: there is no U.S. street
 * address anywhere in it — only "our Boston office". That produces a genuinely
 * useful result to talk through, instead of a perfect score.
 */
export function buildDemoLetter({ written, replyBy, start, end }: DemoDates): string {
  const year = start.slice(0, 4);
  const [writtenOn, reply, first, last] = [written, replyBy, start, end].map(formatDateLong);
  return `Northwind Analytics

${writtenOn}

Dear Amara,

We are delighted to offer you the position of Data Analytics Intern with Northwind
Analytics for the Summer ${year} internship program. Everyone on the Insights team
enjoyed meeting you, and we think you will be a great addition.

Position details

Your internship will begin on ${first} and will end on ${last}. You will
work 40 hours per week, Monday through Friday, and you will be based out of our
Boston office. Your compensation will be $32.00 per hour, paid bi-weekly.

Responsibilities

As a Data Analytics Intern, you will be responsible for building and maintaining
reporting pipelines for the Insights team, writing SQL queries against our customer
data warehouse, and preparing weekly dashboards that summarize product usage trends
for internal stakeholders. You will also support a summer research project analyzing
retention patterns across customer segments, and you will present your findings to
the team at the end of the internship. You will report to Priya Raman, Senior Manager,
Data Insights.

This offer is contingent on your eligibility to work in the United States and on the
successful completion of a standard background check.

Please confirm your acceptance by replying to this letter no later than ${reply}.
We look forward to working with you this summer.

Sincerely,

Daniel Okafor
Director of Talent, Northwind Analytics
Date: ${writtenOn}
`;
}
