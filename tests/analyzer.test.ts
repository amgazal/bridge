import { describe, expect, it } from 'vitest';
import { buildDemoLetter, demoDates } from '../src/data/demoOfferLetter';
import { EMPTY_INTERNSHIP } from '../src/state/initialState';
import type { OfferCheckId } from '../src/types';
import { analyzeOfferLetter, buildConsistencyNotes } from '../src/utils/offerLetterAnalyzer';

const check = (letter: string, id: OfferCheckId) =>
  analyzeOfferLetter(letter, EMPTY_INTERNSHIP, false).checks.find((item) => item.id === id)!;

describe('the built-in letter checker', () => {
  it('finds everything in the sample letter except the address', () => {
    const result = analyzeOfferLetter(buildDemoLetter(demoDates()), EMPTY_INTERNSHIP, false);
    expect(result.checks.filter((item) => item.status !== 'present').map((item) => item.id)).toEqual([
      'employer-address',
    ]);
    expect(result.score).toBe(86);
    expect(result.checks.find((item) => item.id === 'duties')?.evidence).toMatch(/^Responsibilities/);
  });

  it.each([
    'The internship runs from June 7, 2027 to August 13, 2027.',
    'Dates: June 7, 2027 – August 13, 2027',
    'Dates: 06/07/2027 through 08/13/2027',
    'Dates: 2027-06-07 to 2027-08-13',
  ])('reads both ends of a range: %s', (letter) => {
    expect(check(letter, 'start-date').status).toBe('present');
    expect(check(letter, 'end-date').status).toBe('present');
  });

  it('does not take a reply deadline for the last day of work', () => {
    expect(check('This offer is valid until April 20, 2027.', 'end-date').status).not.toBe('present');
  });

  it('calls a vague date unclear and an absent one missing', () => {
    expect(check('You will start in early June.', 'start-date').status).toBe('unclear');
    expect(check('Welcome to the team!', 'start-date').status).toBe('missing');
  });

  it.each(['40 hours per week', '40 hours a week', '40 hrs/week', '40 hours weekly', 'a 40-hour week', '20-25 hours per week'])(
    'reads hours: %s',
    (phrase) => expect(check(`You will work ${phrase}.`, 'hours-per-week').status).toBe('present'),
  );

  it('wants a number, not just "full-time"', () => {
    expect(check('This is a full-time role.', 'hours-per-week').status).toBe('unclear');
  });

  it('needs a street and a city, state and ZIP for the address', () => {
    expect(check('240 Congress Street, Boston, MA 02210', 'employer-address').status).toBe('present');
    expect(check('240 Congress Street', 'employer-address').status).toBe('unclear');
    expect(check('our Boston office', 'employer-address').status).toBe('missing');
  });
});

describe('comparing the letter with what was entered', () => {
  const internship = {
    ...EMPTY_INTERNSHIP,
    employer: 'Northwind Analytics',
    startDate: '2027-06-07',
    endDate: '2027-08-13',
    hoursPerWeek: '40',
  };

  it('accepts the same date in any format', () => {
    for (const dates of ['06/07/2027 to 08/13/2027', 'June 7th, 2027 to 13 August 2027', '2027-06-07, 2027-08-13'])
      expect(buildConsistencyNotes(`Northwind\nAnalytics, ${dates}, 40 hours per week`, internship)).toEqual([]);
  });

  it('reports a different year, employer and hours', () => {
    const notes = buildConsistencyNotes('Contoso, June 7, 2026 to August 13, 2027, 30 hours per week', internship);
    expect(notes).toHaveLength(3);
  });
});
