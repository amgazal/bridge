import type { BridgeState } from '../types';
import { createPersonalState } from '../state/initialState';

const demo = createPersonalState(
  '00000000-0000-4000-8000-000000000001',
  '00000000-0000-4000-8000-000000000002',
);

/**
 * The demo student. Entirely fictional — a made-up person at a made-up company.
 * Used by "Try the demo" so a presenter can reach the interesting screens
 * without typing for two minutes.
 */
export const DEMO_STATE: BridgeState = {
  ...demo,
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
    ...demo.cpt,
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
  },
};

export const DEMO_STUDENT_NAME = 'Amara Okonkwo';
