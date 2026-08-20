/**
 * Demo letter used by the "Try demo offer letter" button.
 *
 * It is deliberately complete except for one thing: there is no U.S. street
 * address anywhere in it — only "our Boston office". That produces a genuinely
 * useful result to talk through, instead of a perfect score.
 */
export const DEMO_OFFER_LETTER = `Northwind Analytics

April 6, 2027

Dear Amara,

We are delighted to offer you the position of Data Analytics Intern with Northwind
Analytics for the Summer 2027 internship program. Everyone on the Insights team
enjoyed meeting you, and we think you will be a great addition.

Position details

Your internship will begin on June 7, 2027 and will end on August 13, 2027. You will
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

Please confirm your acceptance by replying to this letter no later than April 20, 2027.
We look forward to working with you this summer.

Sincerely,

Daniel Okafor
Director of Talent, Northwind Analytics
Date: April 6, 2027
`;

/** Prefill values that match the demo letter, offered alongside it. */
export const DEMO_INTERNSHIP = {
  employer: 'Northwind Analytics',
  role: 'Data Analytics Intern',
  addressCity: 'Boston',
  addressState: 'MA',
  startDate: '2027-06-07',
  endDate: '2027-08-13',
  hoursPerWeek: '40',
};
