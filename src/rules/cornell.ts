/**
 * Every rule, deadline and official link Bridge relies on, in one file.
 *
 * Immigration guidance changes, sometimes twice in one semester. When it does,
 * this is the only file to edit: check each source, change the value, and move
 * RULES_CHECKED_ON. The date is shown to students next to the rules.
 */
export const RULES_CHECKED_ON = '2026-12-25';

const IS = 'https://international.globallearning.cornell.edu';

export const LINKS = {
  cpt: `${IS}/employment-and-taxes/f-1-cpt`,
  placementAgreement: `${IS}/sites/default/files/2026-09/CPT-Placement-Agreement-09292026.pdf`,
  opt: `${IS}/employment-and-taxes/f-1-opt`,
  campusWork: `${IS}/employment-and-taxes/campus-work`,
  ssn: `${IS}/employment-and-taxes/apply-ssn`,
  taxes: `${IS}/employment-and-taxes/us-income-tax-basics`,
  status: `${IS}/maintaining-your-status/maintaining-your-fj-status`,
  leave: `${IS}/maintaining-your-status/leave-absence`,
  travel: `${IS}/travel/travel-signatures-and-i-20ds-2019-reprints`,
  alerts: `${IS}/alerts`,
  advice: `${IS}/get-advice`,
  myStatus: 'https://mystatus.globallearning.cornell.edu/',
  calendar: 'https://registrar.cornell.edu/academic-calendar',
  sevpMessage: 'https://www.ice.gov/doclib/sevis/pdf/bcm_260802.pdf',
  optDhs: 'https://studyinthestates.dhs.gov/',
  uscisI765: 'https://www.uscis.gov/i-765',
  uscisFees: 'https://www.uscis.gov/forms/filing-fees',
  ssa: 'https://www.ssa.gov/number-card/request-number-first-time',
} as const;

/** Source: Cornell International Services, F-1 CPT. */
export const CPT = {
  /** "Apply at least three business weeks before your start date." */
  leadBusinessDays: 15,
  /** One academic year of full-time enrollment before applying. */
  fullTimeSemesters: 2,
  /** The most a student can work per week while classes are in session. */
  termHours: 20,
  /** Twelve months of full-time CPT ends OPT eligibility. */
  fullTimeDaysThatEndOpt: 365,
} as const;

/** Source: Cornell International Services, F-1 OPT, and 8 CFR 214.2(f)(11). */
export const OPT = {
  earliestDaysBeforeEnd: 90,
  latestDaysAfterEnd: 60,
  /** USCIS must receive the form within this many days of the OPT I-20. */
  daysAfterRecommendation: 30,
  /** Total days without a job allowed during the first 12 months of OPT. */
  unemploymentDays: 90,
} as const;

/** Source: Cornell International Services, On-Campus Work. */
export const CAMPUS_JOB = { termHours: 20 } as const;

/** A dated note about a rule that is in dispute or has just changed. */
export const CPT_NOTICE = {
  title: 'CPT rules changed twice in 2026',
  body: 'In August, federal guidance limited CPT to training that every student in a program must complete. On November 17, a court paused that guidance, and Cornell says students who were eligible before can apply again. The case is still open, so check Cornell’s page before you accept a start date.',
  links: [
    { label: 'Cornell’s CPT page', url: LINKS.cpt },
    { label: 'Cornell’s alerts', url: LINKS.alerts },
    { label: 'The paused federal guidance', url: LINKS.sevpMessage },
  ],
} as const;
