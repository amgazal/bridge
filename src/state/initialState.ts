import type { BridgeState, InternshipInfo, OfferLetterState, StudentProfile } from '../types';

export const STATE_VERSION = 1;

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

export const INITIAL_STATE: BridgeState = {
  version: STATE_VERSION,
  situation: null,
  profile: EMPTY_PROFILE,
  internship: EMPTY_INTERNSHIP,
  offerLetter: EMPTY_OFFER_LETTER,
  worksheet: {},
  reviewedRequirements: false,
  flaggedForAdviser: [],
};

/**
 * Merges persisted state over the defaults so a state shape added in a later
 * build does not break a student who already has data in localStorage.
 */
export function hydrate(stored: unknown): BridgeState {
  if (!stored || typeof stored !== 'object') return INITIAL_STATE;
  const partial = stored as Partial<BridgeState>;
  if (partial.version !== STATE_VERSION) return INITIAL_STATE;

  return {
    ...INITIAL_STATE,
    ...partial,
    profile: { ...EMPTY_PROFILE, ...partial.profile },
    internship: { ...EMPTY_INTERNSHIP, ...partial.internship },
    offerLetter: { ...EMPTY_OFFER_LETTER, ...partial.offerLetter },
    worksheet: { ...partial.worksheet },
    flaggedForAdviser: Array.isArray(partial.flaggedForAdviser) ? partial.flaggedForAdviser : [],
  };
}
