import type {
  BridgeState,
  CptWorkflowState,
  InternshipInfo,
  OfferLetterState,
  StudentProfile,
} from '../types';

/** Bumped when the persisted shape changes. */
export const STATE_VERSION = 3;

// Frozen because every new student starts from these same objects.
export const EMPTY_PROFILE: StudentProfile = Object.freeze({
  university: 'Cornell University',
  immigrationStatus: 'F-1',
  degreeLevel: '',
  major: '',
  academicYear: '',
  fullTimeSemestersCompleted: '',
  expectedGraduation: '',
});

export const EMPTY_INTERNSHIP: InternshipInfo = Object.freeze({
  employer: '',
  role: '',
  addressStreet: '',
  addressCity: '',
  addressState: '',
  addressZip: '',
  startDate: '',
  endDate: '',
  hoursPerWeek: '',
  roleDescription: '',
  offerLetterReceived: '',
});

export const EMPTY_OFFER_LETTER: OfferLetterState = Object.freeze({
  text: '',
  analyzedAt: null,
  analysis: null,
  usedDemoLetter: false,
});

export const EMPTY_CPT: CptWorkflowState = Object.freeze({
  internship: EMPTY_INTERNSHIP,
  offerLetter: EMPTY_OFFER_LETTER,
  worksheet: {},
  reviewedRequirements: false,
  placementAgreementSigned: false,
  request: 'preparing',
  flaggedForAdviser: [],
});

export const INITIAL_STATE: BridgeState = Object.freeze({
  version: STATE_VERSION,
  activeWorkflow: null,
  demoMode: false,
  profile: EMPTY_PROFILE,
  cpt: EMPTY_CPT,
});

/**
 * Brings older persisted state forward instead of discarding a student's work.
 * Returns null when the state is too old to migrate.
 */
function migrate(partial: Partial<BridgeState>): Partial<BridgeState> | null {
  if (partial.version === STATE_VERSION) return partial;

  // v2 → v3: analyses gained a `source`. Everything stored then was local.
  if (partial.version === 2) {
    const analysis = partial.cpt?.offerLetter?.analysis;
    return {
      ...partial,
      version: STATE_VERSION,
      cpt: partial.cpt
        ? {
            ...partial.cpt,
            offerLetter: {
              ...partial.cpt.offerLetter,
              analysis: analysis ? { ...analysis, source: 'local' } : null,
            },
          }
        : undefined,
    };
  }

  return null;
}

/**
 * Merges persisted state over the defaults so a field added in a later build
 * does not break a student who already has data in localStorage.
 */
export function hydrate(stored: unknown): BridgeState {
  if (!stored || typeof stored !== 'object') return INITIAL_STATE;
  const partial = migrate(stored as Partial<BridgeState>);
  if (!partial) return INITIAL_STATE;

  return {
    ...INITIAL_STATE,
    ...partial,
    profile: { ...EMPTY_PROFILE, ...partial.profile },
    cpt: {
      ...EMPTY_CPT,
      ...partial.cpt,
      internship: { ...EMPTY_INTERNSHIP, ...partial.cpt?.internship },
      offerLetter: { ...EMPTY_OFFER_LETTER, ...partial.cpt?.offerLetter },
      worksheet: { ...partial.cpt?.worksheet },
      flaggedForAdviser: Array.isArray(partial.cpt?.flaggedForAdviser)
        ? partial.cpt.flaggedForAdviser
        : [],
    },
  };
}
