import type {
  BridgeState,
  CptWorkflowState,
  InternshipInfo,
  OfferLetterState,
  StudentProfile,
} from '../types';

/** Bumped when the persisted shape changes; older state is discarded. */
export const STATE_VERSION = 2;

export const EMPTY_PROFILE: StudentProfile = {
  university: 'Cornell University',
  immigrationStatus: 'F-1',
  degreeLevel: '',
  major: '',
  academicYear: '',
  fullTimeSemestersCompleted: '',
  expectedGraduation: '',
};

export const EMPTY_INTERNSHIP: InternshipInfo = {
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
};

export const EMPTY_OFFER_LETTER: OfferLetterState = {
  text: '',
  analyzedAt: null,
  analysis: null,
  usedDemoLetter: false,
};

export const EMPTY_CPT: CptWorkflowState = {
  internship: EMPTY_INTERNSHIP,
  offerLetter: EMPTY_OFFER_LETTER,
  worksheet: {},
  reviewedRequirements: false,
  flaggedForAdviser: [],
};

export const INITIAL_STATE: BridgeState = {
  version: STATE_VERSION,
  activeWorkflow: null,
  demoMode: false,
  profile: EMPTY_PROFILE,
  cpt: EMPTY_CPT,
};

/**
 * Merges persisted state over the defaults so a field added in a later build
 * does not break a student who already has data in localStorage.
 */
export function hydrate(stored: unknown): BridgeState {
  if (!stored || typeof stored !== 'object') return INITIAL_STATE;
  const partial = stored as Partial<BridgeState>;
  if (partial.version !== STATE_VERSION) return INITIAL_STATE;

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
