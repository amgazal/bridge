import type { BridgeState } from '../types';
import { demoDates } from './demoOfferLetter';
import { EMPTY_CPT, EMPTY_OFFER_LETTER, STATE_VERSION } from '../state/initialState';

/**
 * The demo student. Entirely fictional — a made-up person at a made-up company.
 * Used by "Try the demo" so a presenter can reach the interesting screens
 * without typing for two minutes.
 */
export function buildDemoState(): BridgeState {
  const dates = demoDates();
  return {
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
    expectedGraduation: dates.graduation,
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
      startDate: dates.start,
      endDate: dates.end,
      hoursPerWeek: '40',
      roleDescription:
        'Build and maintain reporting pipelines for the Insights team, write SQL against the customer data warehouse, and analyze product usage trends.',
      offerLetterReceived: 'yes',
    },
    offerLetter: EMPTY_OFFER_LETTER,
  },
  };
}
