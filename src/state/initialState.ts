import type {
  BridgeState,
  CptWorkflowState,
  InternshipInfo,
  OfferLetterState,
  StudentProfile,
} from '../types';

/** Bumped when the persisted shape changes. */
export const STATE_VERSION = 4;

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
