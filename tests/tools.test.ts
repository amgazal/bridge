import { describe, expect, it } from 'vitest';
import { buildCalendar } from '../src/utils/calendarFile';
import { addDays, findDates, overlapsSemester, subtractBusinessDays } from '../src/utils/dates';
import { draftEmployerEmail } from '../src/utils/employerEmail';
import { parseIsoDate } from '../src/utils/format';
import { analyzeOfferLetter } from '../src/utils/offerLetterAnalyzer';
import { redactIdentifiers } from '../src/utils/redact';
import { EMPTY_INTERNSHIP } from '../src/state/initialState';
import { checkHours } from '../src/workflows/campus-job/hours';
import { optDates, optStatus } from '../src/workflows/opt/dates';

describe('dates', () => {
  it('rejects days that do not exist', () => {
    expect(parseIsoDate('2027-02-31')).toBeNull();
    expect(parseIsoDate('2028-02-29')).not.toBeNull();
  });
  it('crosses months, years and clock changes', () => {
    expect(addDays('2027-03-13', 1)).toBe('2027-03-14');
    expect(addDays('2027-12-31', 1)).toBe('2028-01-01');
    expect(subtractBusinessDays('2027-01-04', 1)).toBe('2027-01-01');
  });
  it('finds dates written in different ways', () => {
    expect(findDates('Sept. 5, 2027, 5th June 2027 and 1/2/27')).toEqual(['2027-09-05', '2027-06-05', '2027-01-02']);
  });
  it('knows a summer from a semester', () => {
    expect(overlapsSemester('2027-05-20', '2027-08-20')).toBe(false);
    expect(overlapsSemester('2027-06-01', '2027-10-01')).toBe(true);
  });
});

describe('OPT dates', () => {
  it('opens 90 days before the program ends and closes 60 days after', () => {
    expect(optDates('2028-05-20', null)).toEqual({
      opens: '2028-02-20',
      closes: '2028-07-19',
      earliestStart: '2028-05-21',
      latestStart: '2028-07-19',
    });
  });
  it('uses the 30-day limit when it comes first, and only then', () => {
    expect(optDates('2028-05-20', '2028-03-01').closes).toBe('2028-03-31');
    expect(optDates('2028-05-20', '2028-07-10').closes).toBe('2028-07-19');
  });
  it('says whether the window is open', () => {
    const dates = optDates('2028-05-20', null);
    expect(optStatus(dates, '2028-02-19')).toContain('in 1 day');
    expect(optStatus(dates, '2028-02-20')).toContain('You can apply now');
    expect(optStatus(dates, '2028-07-19')).toContain('Today is the last day');
    expect(optStatus(dates, '2028-07-20')).toContain('closed');
  });
});

describe('campus job hours', () => {
  it('adds every job together', () => {
    expect(checkHours(['12', '12'], 'term').status).toBe('over');
    expect(checkHours(['10', '10'], 'term').status).toBe('at-limit');
    expect(checkHours(['10', ''], 'term').status).toBe('ok');
    expect(checkHours(['40'], 'break').status).toBe('break');
    expect(checkHours([''], 'term').status).toBe('empty');
  });
});

describe('removing identifiers before a letter is sent', () => {
  it('removes the numbers and keeps the letter', () => {
    const clean = redactIdentifiers(
      'SSN 123-45-6789, SEVIS N0012345678, A123456789, Passport No: X1234567, Date of birth: May 4, 2006. Start June 7, 2027 at 240 Congress Street, Boston, MA 02210. Call 617-555-0100.',
    );
    for (const secret of ['123-45-6789', 'N0012345678', 'A123456789', 'X1234567', 'May 4, 2006'])
      expect(clean).not.toContain(secret);
    expect(clean).toContain('Start June 7, 2027 at 240 Congress Street, Boston, MA 02210. Call 617-555-0100.');
  });
});

describe('the email to an employer', () => {
  it('asks for each missing detail, and only those', () => {
    const analysis = analyzeOfferLetter('You will work 40 hours per week.', EMPTY_INTERNSHIP, false);
    const draft = draftEmployerEmail(analysis, { role: 'Data Intern' })!;
    expect(draft.subject).toContain('Data Intern');
    expect(draft.body).toContain('full street address');
    expect(draft.body).not.toContain('number of hours');
  });
});

describe('calendar file', () => {
  it('escapes text and folds long lines', () => {
    const file = buildCalendar([{ title: 'A, B; C', date: '2027-05-17', description: 'x'.repeat(200) }]);
    expect(file).toContain('SUMMARY:A\\, B\\; C');
    expect(file).toContain('DTSTART;VALUE=DATE:20270517');
    expect(file.split('\r\n').every((line) => line.length <= 75)).toBe(true);
  });
});
