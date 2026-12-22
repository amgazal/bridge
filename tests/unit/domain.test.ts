import { expect, it } from 'vitest';
import { DEMO_STATE } from '../../src/data/demoScenario';
import { DEMO_OFFER_LETTER as letter } from '../../src/data/demoOfferLetter';
import { cptEngine as engine } from '../../src/workflows/cpt/engine';
import { CPT_WORKSHEET_QUESTIONS } from '../../src/workflows/cpt/worksheet';
import { analyzeOfferLetter, buildConsistencyNotes } from '../../src/utils/offerLetterAnalyzer';
import { parseIsoDate } from '../../src/utils/format';
import { INITIAL_STATE } from '../../src/state/initialState';

const internship = DEMO_STATE.cpt.internship;
const full = letter.replace(
  'Boston office',
  'Boston office, 240 Congress Street, Boston, MA 02210',
);
function prepared() {
  const state = structuredClone(DEMO_STATE);
  state.cpt.reviewedRequirements = true;
  state.cpt.offerLetter.analysis = analyzeOfferLetter(full, internship);
  for (const q of CPT_WORKSHEET_QUESTIONS)
    state.cpt.worksheet[q.id] = q.options?.[0].value ?? 'Example';
  return state;
}

it.each([
  [INITIAL_STATE, 'complete-profile'],
  [DEMO_STATE, 'check-offer-letter'],
  [prepared(), 'submit-to-cornell'],
] as const)('selects the next action %#', (state, id) => {
  expect(engine.getNextAction(state).id).toBe(id);
});
it.each(['not-sure', 'Not sure yet', 'unsure', "I don't know", 'idk'])(
  'keeps %s open',
  (answer) => {
    const state = prepared();
    state.cpt.worksheet['registering-for-credit'] = answer;
    expect(engine.getNextAction(state).id).toBe('confirm-with-authority');
  },
);
it('keeps flagged answers open', () => {
  const state = prepared();
  state.cpt.flaggedForAdviser = ['work-address'];
  expect(engine.getNextAction(state).id).toBe('confirm-with-authority');
});
it.each([
  ['Cornell University', 'J-1'],
  ['Example', 'F-1'],
  ['Cornell College', 'F-1'],
])('limits guidance for %s %s', (university, immigrationStatus) => {
  const state = prepared();
  Object.assign(state.profile, { university, immigrationStatus });
  expect(engine.getNextAction(state).id).toBe('unsupported-profile');
});
it('finishes only preparation', () => {
  expect(engine.progress(prepared())).toMatchObject({ completed: 4, total: 4 });
  expect(
    engine
      .buildPathway(prepared())
      .slice(4)
      .some((s) => s.status === 'complete'),
  ).toBe(false);
});
it.each([
  [letter, 86, 'almost'],
  [full, 100, 'ready'],
  [full.replace('Date: April 6, 2027', ''), 93, 'almost'],
] as const)('scores document %#', (text, score, band) => {
  expect(analyzeOfferLetter(text, internship)).toMatchObject({ score, band });
});
it.each([
  ['2027-02-29', false],
  ['2028-02-29', true],
  ['2027-04-31', false],
  ['2027-13-31', false],
])('validates %s', (date, valid) => expect(Boolean(parseIsoDate(String(date)))).toBe(valid));
it('compares years', () => {
  expect(buildConsistencyNotes(letter.replaceAll('2027', '2028'), internship)).toHaveLength(2);
});
it.each([
  ['no letter', 'request-offer-letter'],
  ['missing employer', 'complete-internship'],
  ['missing address', 'fix-offer-employer-address'],
  ['review', 'review-requirements'],
  ['worksheet', 'continue-worksheet'],
  ['unanswered adviser question', 'confirm-with-authority'],
])('orders transitions for %s', (scenario, id) => {
  const state = prepared();
  const { cpt } = state;
  if (scenario === 'no letter') cpt.internship.offerLetterReceived = 'no';
  if (scenario === 'missing employer') cpt.internship.employer = '';
  if (scenario === 'missing address')
    cpt.offerLetter.analysis = analyzeOfferLetter(letter, internship);
  if (scenario === 'review') cpt.reviewedRequirements = false;
  if (scenario === 'worksheet') cpt.worksheet = {};
  if (scenario === 'unanswered adviser question') delete cpt.worksheet['prior-cpt'];
  expect(engine.getNextAction(state).id).toBe(id);
});
it.each(['June 7, 2027', '06/07/2027', '2027-06-07', '7 June 2027', 'Jun 7th, 2027'])(
  'recognizes %s',
  (date) => {
    const text = letter.replace('June 7, 2027', date);
    expect(buildConsistencyNotes(text, internship)).toEqual([]);
    expect(
      analyzeOfferLetter(text, internship).checks.find((c) => c.id === 'start-date')?.status,
    ).toBe('present');
  },
);
it('rejects an impossible date within a letter', () => {
  const invalid = letter.replace('June 7, 2027', 'June 31, 2027');
  expect(
    analyzeOfferLetter(invalid, internship).checks.find((c) => c.id === 'start-date')?.status,
  ).not.toBe('present');
});

it('requires another check for legacy results with an unresolved mismatch', () => {
  const state = prepared();
  state.cpt.offerLetter.analysis!.consistencyNotes = ['Review the dates.'];
  expect(engine.getNextAction(state).id).toBe('check-offer-letter');
  expect(engine.progress(state).completed).toBeLessThan(4);
});
