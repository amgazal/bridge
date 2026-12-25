import { describe, expect, it } from 'vitest';
import { buildDemoLetter, demoDates } from '../src/data/demoOfferLetter';
import { buildDemoState } from '../src/data/demoScenario';
import { INITIAL_STATE, hydrate } from '../src/state/initialState';
import type { BridgeState } from '../src/types';
import { analyzeOfferLetter } from '../src/utils/offerLetterAnalyzer';
import { cptEngine } from '../src/workflows/cpt/engine';
import { CPT_REQUIRED_QUESTION_IDS } from '../src/workflows/cpt/worksheet';
import { applyByDate, timingFindings } from '../src/workflows/cpt/timing';

const next = (state: BridgeState) => cptEngine.getNextAction(state).id;
const stage = (state: BridgeState, id: string) =>
  cptEngine.buildPathway(state).find((item) => item.id === id)!.status;

function readyState(): BridgeState {
  const state = buildDemoState();
  const letter = `${buildDemoLetter(demoDates())}\n240 Congress Street, Boston, MA 02210`;
  state.cpt.offerLetter = {
    text: letter,
    analysis: analyzeOfferLetter(letter, state.cpt.internship, false),
    analyzedAt: null,
    usedDemoLetter: false,
  };
  state.cpt.reviewedRequirements = true;
  state.cpt.worksheet = Object.fromEntries(CPT_REQUIRED_QUESTION_IDS.map((id) => [id, 'answer']));
  return state;
}

const withInternship = (changes: Partial<BridgeState['cpt']['internship']>) => {
  const state = buildDemoState();
  state.cpt.internship = { ...state.cpt.internship, ...changes };
  return state;
};
const ids = (state: BridgeState, today: string) => timingFindings(state, today).map((item) => item.id);

describe('the next step', () => {
  it('goes from profile to a finished request, one step at a time', () => {
    expect(next(INITIAL_STATE)).toBe('complete-profile');
    expect(next(buildDemoState())).toBe('check-offer-letter');

    const state = readyState();
    expect(next({ ...state, cpt: { ...state.cpt, reviewedRequirements: false } })).toBe('review-requirements');
    expect(next({ ...state, cpt: { ...state.cpt, worksheet: {} } })).toBe('continue-worksheet');
    expect(next(state)).toBe('placement-agreement');

    state.cpt.placementAgreementSigned = true;
    expect(next(state)).toBe('submit-to-cornell');
    state.cpt.request = 'submitted';
    expect(next(state)).toBe('wait-for-review');
    state.cpt.request = 'approved';
    expect(next(state)).toBe('check-i20');
  });

  it('stops a student whose status CPT does not cover', () => {
    const state = buildDemoState();
    state.profile = { ...state.profile, immigrationStatus: 'J-1' };
    expect(next(state)).toBe('check-status');
  });

  it('never marks Cornell’s decisions done before the student reports them', () => {
    const state = readyState();
    state.cpt.placementAgreementSigned = true;
    for (const id of ['academic-review', 'iss-review', 'authorization'])
      expect(stage(state, id)).not.toBe('complete');
    state.cpt.request = 'submitted';
    expect(stage(state, 'academic-review')).toBe('current');
    expect(stage(state, 'authorization')).toBe('upcoming');
    state.cpt.request = 'approved';
    expect(stage(state, 'authorization')).toBe('complete');
    expect(stage(state, 'begin-internship')).toBe('current');
  });

  it('counts only the student’s own steps as progress', () => {
    const state = readyState();
    state.cpt.request = 'approved';
    const { completed, total } = cptEngine.progress(state);
    expect(completed).toBeLessThanOrEqual(total);
  });
});

describe('dates and limits', () => {
  it('counts back fifteen weekdays', () => {
    expect(applyByDate(withInternship({ startDate: '2027-06-07' }))).toBe('2027-05-17');
  });

  it('is quiet about an ordinary summer internship', () => {
    expect(ids(withInternship({ startDate: '2027-06-07', endDate: '2027-08-13' }), '2027-01-10')).toEqual([]);
  });

  it('warns when the three weeks have started, and when the start has passed', () => {
    const state = withInternship({ startDate: '2027-06-07', endDate: '2027-08-13' });
    expect(ids(state, '2027-05-17')).toEqual([]);
    expect(ids(state, '2027-05-18')).toEqual(['late']);
    expect(ids(state, '2027-06-07')).toEqual(['start-passed']);
    state.cpt.request = 'submitted';
    expect(ids(state, '2027-05-25')).toEqual([]);
  });

  it('warns about full-time work in a semester but not 20 hours', () => {
    const fall = { startDate: '2027-09-06', endDate: '2027-12-03' };
    expect(ids(withInternship({ ...fall, hoursPerWeek: '40' }), '2027-01-10')).toContain('term-hours');
    expect(ids(withInternship({ ...fall, hoursPerWeek: '20' }), '2027-01-10')).not.toContain('term-hours');
  });

  it('warns about a year of full-time CPT and work after graduation', () => {
    const state = withInternship({ startDate: '2027-06-07', endDate: '2028-06-06' });
    state.profile = { ...state.profile, expectedGraduation: '2028-05-20' };
    expect(ids(state, '2027-01-10')).toEqual(expect.arrayContaining(['opt', 'graduation']));
  });

  it('warns below two semesters', () => {
    const state = buildDemoState();
    state.profile = { ...state.profile, fullTimeSemestersCompleted: '1' };
    expect(ids(state, '2020-01-01')).toContain('semesters');
  });
});

describe('saved work', () => {
  it('keeps a student’s answers from before the newest fields existed', () => {
    const { placementAgreementSigned: _a, request: _b, ...cpt } = readyState().cpt;
    const restored = hydrate({ ...readyState(), demoMode: false, activeWorkflow: 'travel', cpt });
    expect(restored.cpt.worksheet).toEqual(cpt.worksheet);
    expect(restored.cpt.request).toBe('preparing');
    expect(() => cptEngine.getNextAction(restored)).not.toThrow();
  });

  it('survives junk in storage', () => {
    for (const junk of [null, 'x', 3, [], {}, { version: 99 }]) expect(hydrate(junk)).toEqual(INITIAL_STATE);
  });
});

it('the demo always starts in the future', () => {
  for (const today of ['2026-12-25', '2027-05-30', '2027-06-20', '2030-04-01'])
    expect(demoDates(new Date(`${today}T12:00:00`)).start > today).toBe(true);
});
