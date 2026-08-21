import type { BridgeState } from '../types';
import { EMPTY_CPT, EMPTY_OFFER_LETTER, STATE_VERSION } from '../state/initialState';

/**
 * The demo student. Entirely fictional — a made-up person at a made-up company.
 * Used by "Try the demo" so a presenter can reach the interesting screens
 * without typing for two minutes.
 */
export const DEMO_STATE: BridgeState = {
  version: STATE_VERSION,
  activeWorkflow: 'cpt',
  demoMode: true,
  profile: {
    university: 'Cornell University',
    immigrationStatus: 'F-1',
    degreeLevel: 'bachelors',
    major: 'Information Science',
    academicYear: 'junior',
    fullTimeSemestersCompleted: '4',
    expectedGraduation: '2028-05-20',
  },
  cpt: {
    ...EMPTY_CPT,
    internship: {
      employer: 'Northwind Analytics',
      role: 'Data Analytics Intern',
      addressStreet: '240 Congress Street, Suite 500',
      addressCity: 'Boston',
      addressState: 'MA',
      addressZip: '02210',
      startDate: '2027-06-07',
      endDate: '2027-08-13',
      hoursPerWeek: '40',
      roleDescription:
        'Build and maintain reporting pipelines for the Insights team, write SQL against the customer data warehouse, and analyze product usage trends.',
      offerLetterReceived: 'yes',
    },
    offerLetter: EMPTY_OFFER_LETTER,
    worksheet: {},
    reviewedRequirements: false,
    flaggedForAdviser: [],
  },
};

export const DEMO_STUDENT_NAME = 'Amara Okonkwo';
