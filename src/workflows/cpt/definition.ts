import type {
  Authority,
  Requirement,
  Source,
  UnderstandPoint,
  WorkflowStage,
  WorkflowTool,
} from '../types';

export const CPT_AUTHORITIES: Authority[] = [
  {
    id: 'adviser',
    label: 'Your academic adviser or department',
    shortLabel: 'Your adviser',
    kind: 'adviser',
    decides: 'Whether the internship is genuinely part of your academic program.',
  },
  {
    id: 'cornell-iss',
    label: 'Cornell Office of Global Learning — International Services',
    shortLabel: 'Cornell',
    kind: 'university',
    decides:
      'Whether you are eligible, what you must submit, and whether training is authorized.',
  },
  {
    id: 'employer',
    label: 'Your employer',
    shortLabel: 'Employer',
    kind: 'employer',
    decides: 'What your offer letter says — dates, hours, duties, and work location.',
  },
];

export const CPT_SOURCES: Source[] = [
  {
    id: 'cornell-iss-cpt',
    label: 'Cornell Office of Global Learning — International Services',
    detail:
      'Cornell publishes the official CPT eligibility criteria, request steps, and processing times. This is the only authoritative source for what Cornell requires of you.',
    url: 'https://global.cornell.edu',
  },
  {
    id: 'dhs-study-in-the-states',
    label: 'Study in the States — U.S. Department of Homeland Security',
    detail:
      'The federal source for what CPT is and the conditions attached to it. Cornell applies these rules to your case; it does not create them.',
    url: 'https://studyinthestates.dhs.gov',
  },
  {
    id: 'department-handbook',
    label: 'Your program handbook or department student services',
    detail:
      'Programs differ on which course or requirement an internship attaches to, and on whether you register for credit.',
  },
  {
    id: 'offer-letter',
    label: 'Your employer’s offer letter',
    detail:
      'The dates, hours, duties, and work address on your request all have to match the letter exactly.',
  },
];

/**
 * The CPT journey as a student experiences it. Bridge can help with the first
 * four stages; the last four belong to Cornell and are only reflected here.
 */
export const CPT_STAGES: WorkflowStage[] = [
  {
    id: 'offer-received',
    preparation: true,
    title: 'Offer received',
    summary: 'You have a written internship offer with dates, hours, duties, and a work address.',
    owner: 'employer',
    authorityId: 'employer',
    requiresAuthorityDecision: false,
    requirementIds: ['offer-letter-document'],
  },
  {
    id: 'review-requirements',
    preparation: true,
    title: 'Review CPT requirements',
    summary: 'Understand what CPT is and what has to be true before you request it.',
    owner: 'you',
    requiresAuthorityDecision: false,
  },
  {
    id: 'check-offer-letter',
    preparation: true,
    title: 'Check offer letter',
    summary: 'Confirm your letter contains the details a CPT request is built from.',
    owner: 'you',
    requiresAuthorityDecision: false,
    requirementIds: ['offer-letter-document', 'work-address', 'exact-dates'],
  },
  {
    id: 'prepare-request',
    preparation: true,
    title: 'Prepare university request',
    summary: 'Gather your answers so Cornell’s official request takes minutes, not days.',
    owner: 'you',
    requiresAuthorityDecision: false,
    requirementIds: ['academic-connection', 'course-attachment', 'enrollment-history'],
  },
  {
    id: 'academic-review',
    title: 'Academic / adviser review',
    summary: 'Your academic adviser confirms the internship’s connection to your program.',
    owner: 'authority',
    authorityId: 'adviser',
    requiresAuthorityDecision: true,
    requirementIds: ['academic-connection', 'course-attachment'],
  },
  {
    id: 'iss-review',
    title: 'International Services review',
    summary: 'Cornell’s international student office reviews your request and decides.',
    owner: 'authority',
    authorityId: 'cornell-iss',
    requiresAuthorityDecision: true,
    requirementIds: ['enrollment-history'],
  },
  {
    id: 'authorization',
    title: 'Receive updated CPT I-20',
    summary:
      'If approved, Cornell issues an updated I-20 reflecting the authorization, employer, and dates.',
    owner: 'authority',
    authorityId: 'cornell-iss',
    requiresAuthorityDecision: true,
  },
  {
    id: 'begin-internship',
    title: 'Begin internship',
    summary: 'Start work only on or after the authorized start date on your I-20.',
    owner: 'you',
    requiresAuthorityDecision: false,
  },
];

export const CPT_REQUIREMENTS: Requirement[] = [
  {
    id: 'offer-letter-document',
    label: 'Written offer letter from your employer',
    description:
      'An identifiable employer document stating your role, dates, hours, duties, and U.S. work address.',
    trust: 'bridge-checked',
    necessity: 'core',
    sourceIds: ['offer-letter'],
  },
  {
    id: 'exact-dates',
    label: 'Exact start and end dates',
    description:
      'Authorization covers one specific date range. Your request, your letter, and your I-20 all have to agree.',
    trust: 'bridge-checked',
    necessity: 'core',
    sourceIds: ['offer-letter'],
  },
  {
    id: 'work-address',
    label: 'Full U.S. work address',
    description:
      'The physical site where you will work, including street number, city, state, and ZIP code.',
    trust: 'bridge-checked',
    necessity: 'core',
    sourceIds: ['offer-letter'],
  },
  {
    id: 'academic-connection',
    label: 'Academic connection to your program',
    description:
      'A written explanation of why this specific job belongs to your specific field of study.',
    trust: 'authority-confirms',
    authorityId: 'adviser',
    necessity: 'core',
    sourceIds: ['department-handbook'],
  },
  {
    id: 'course-attachment',
    label: 'Course or program requirement the internship attaches to',
    description:
      'The named course, credit, or degree requirement that makes the internship curricular.',
    trust: 'authority-confirms',
    authorityId: 'adviser',
    necessity: 'core',
    sourceIds: ['department-handbook'],
  },
  {
    id: 'enrollment-history',
    label: 'Enrollment history',
    description:
      'Cornell verifies your completed full-time enrollment against your official record.',
    trust: 'authority-confirms',
    authorityId: 'cornell-iss',
    necessity: 'core',
    sourceIds: ['cornell-iss-cpt'],
  },
  {
    id: 'supervisor',
    label: 'Supervisor name and title',
    description:
      'Commonly requested so the training has an accountable contact. Bridge treats this as supporting information.',
    trust: 'student-provided',
    necessity: 'supporting',
  },
  {
    id: 'prior-cpt',
    label: 'Prior CPT history',
    description:
      'Useful context for your adviser conversation. Cornell can see your authorization history directly.',
    trust: 'authority-confirms',
    authorityId: 'cornell-iss',
    necessity: 'supporting',
  },
];

export const CPT_TOOLS: WorkflowTool[] = [
  {
    id: 'offer-letter',
    label: 'Offer letter checker',
    navLabel: 'Offer letter',
    to: '/offer-letter',
    description: 'Check your letter for the details a CPT request is built from.',
  },
  {
    id: 'worksheet',
    label: 'CPT preparation worksheet',
    navLabel: 'Worksheet',
    to: '/cpt-prep',
    description: 'Prepare every answer before you open Cornell’s official request.',
  },
];

export const CPT_UNDERSTAND_POINTS: UnderstandPoint[] = [
  {
    title: 'CPT is training that is part of your program',
    body: 'Curricular Practical Training is work authorization tied to your academic program — the internship has to relate to your field of study, and your program has to recognize that connection.',
  },
  {
    title: 'It is authorized before you start, never after',
    body: 'Authorization has to be in place before your first day of work. Employers rarely know this, so the start date on your offer letter may need to move.',
  },
  {
    title: 'Enrollment history usually matters',
    body: 'F-1 students are generally expected to have completed a period of full-time enrollment before CPT. The exact rule depends on your program, and Cornell confirms whether you meet it.',
  },
  {
    title: 'Part-time and full-time are treated differently',
    body: 'Twenty hours or less per week and more than twenty hours per week are handled as different categories, with different implications during the academic year.',
  },
  {
    title: 'It is employer-specific and date-specific',
    body: 'Authorization covers one employer, one location, and one date range. Changing employer, address, or dates means going back to Cornell.',
  },
  {
    title: 'Cornell makes the determination',
    body: 'Bridge helps you understand and prepare. Whether you are eligible, and what you must submit, is decided by your academic adviser and Cornell’s international student services office.',
  },
];
