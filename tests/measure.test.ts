import { describe, expect, it } from 'vitest';
import { EMPTY_INTERNSHIP } from '../src/state/initialState';
import { analyzeOfferLetter } from '../src/utils/offerLetterAnalyzer';
import { letters } from './letters';

/** Every answer the checker gives on a set of made-up letters, against a careful reader's. */
function measure(group: Parameters<typeof letters>[0]) {
  const result = { right: 0, saidFineButWasNot: 0, askedWithoutNeed: 0 };
  for (const letter of letters(group)) {
    for (const check of analyzeOfferLetter(letter.text, EMPTY_INTERNSHIP, false).checks) {
      const found = check.status === 'present';
      const there = letter.answers[check.id] === 'present';
      if (found === there) result.right += 1;
      else if (found) result.saidFineButWasNot += 1;
      else result.askedWithoutNeed += 1;
    }
  }
  return result;
}

// Seven answers for each of 80 letters. docs/CHECKER.md has the full story behind these numbers.
describe('how often the built-in checker is right', () => {
  it('reads ordinary letters', () => {
    const result = measure('final');
    expect(result.right).toBeGreaterThanOrEqual(555);
    expect(result.saidFineButWasNot).toBeLessThanOrEqual(2);
  });

  it('asks rather than reassures when the wording is awkward', () => {
    const result = measure('awkward');
    expect(result.right).toBeGreaterThanOrEqual(400);
    expect(result.saidFineButWasNot).toBe(0);
  });
});
