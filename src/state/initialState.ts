import type {
  BridgeState,
  CptWorkflowState,
  InternshipInfo,
  OfferLetterState,
  StudentProfile,
} from '../types';

/** Bumped when the persisted shape changes. */
export const STATE_VERSION = 5;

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
  documentRevision: 0,
  inputRevision: 0,
  text: '',
  analyzedAt: null,
  analysis: null,
  usedDemoLetter: false,
};

export function createCptInstance(
  ownerId: string,
  instanceId: string = crypto.randomUUID(),
): CptWorkflowState {
  return {
    instanceId,
    ownerId,
    definitionId: 'cpt',
    documentRevision: 0,
    inputRevision: 0,
    internship: { ...EMPTY_INTERNSHIP },
    offerLetter: { ...EMPTY_OFFER_LETTER },
    worksheet: {},
    reviewedRequirements: false,
    flaggedForAdviser: [],
    resolvedQuestions: [],
  };
}

export function createPersonalState(
  profileId: string = crypto.randomUUID(),
  instanceId?: string,
): BridgeState {
  return {
    version: STATE_VERSION,
    activeWorkflow: null,
    demoMode: false,
    profileId,
    profile: { ...EMPTY_PROFILE },
    cpt: createCptInstance(profileId, instanceId),
    otherInstances: [],
  };
}

export const INITIAL_STATE = createPersonalState();
