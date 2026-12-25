import { LINKS } from '../../rules/cornell';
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
    label: 'Cornell International Services',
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
    decides: 'What your offer letter says: dates, hours, duties, and work location.',
  },
];

export const CPT_SOURCES: Source[] = [
  {
    id: 'cornell-iss-cpt',
    label: 'Cornell International Services',
    detail:
      'Cornell publishes the official CPT eligibility criteria, request steps, and processing times. This is the only authoritative source for what Cornell requires of you.',
    url: LINKS.cpt,
  },
  {
    id: 'dhs-study-in-the-states',
    label: 'Study in the States, U.S. Department of Homeland Security',
    detail:
      'The federal source for what CPT is and the conditions attached to it. Cornell applies these rules to your case; it does not create them.',
    url: LINKS.optDhs,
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
    title: 'Offer received',
    summary: 'You have a written internship offer with dates, hours, duties, and a work address.',
    owner: 'employer',
    authorityId: 'employer',
    requiresAuthorityDecision: false,
    requirementIds: ['offer-letter-document'],
  },
  {
    id: 'review-requirements',
    title: 'Review CPT requirements',
    summary: 'Understand what CPT is and what has to be true before you request it.',
    owner: 'you',
    requiresAuthorityDecision: false,
  },
  {
    id: 'check-offer-letter',
    title: 'Check offer letter',
    summary: 'Confirm your letter contains the details a CPT request is built from.',
    owner: 'you',
    requiresAuthorityDecision: false,
    requirementIds: ['offer-letter-document', 'work-address', 'exact-dates'],
  },
  {
    id: 'prepare-request',
    title: 'Prepare university request',
    summary: 'Gather your answers so Cornell’s official request takes minutes, not days.',
    owner: 'you',
    requiresAuthorityDecision: false,
    requirementIds: [
      'academic-connection',
      'course-attachment',
      'enrollment-history',
      'placement-agreement',
    ],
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
    id: 'placement-agreement',
    label: 'CPT placement agreement',
    description:
      'A Cornell form, required since fall 2026. Your employer, your adviser and you all sign it.',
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
    title: 'CPT has to be part of your degree',
    body: 'Curricular Practical Training covers work your program asks for: a required internship, a course that needs a job, a co-op, or dissertation research. The work also has to relate directly to your major.',
  },
  {
    title: 'You need your new I-20 before you start',
    body: 'Cornell can’t backdate CPT, and you can’t work while you wait for it. Employers often don’t know this, so tell yours early.',
  },
  {
    title: 'Apply at least three business weeks ahead',
    body: 'Review usually takes about three weeks. You also need a placement agreement signed by your employer, your adviser and you, so start on that before the three weeks begin.',
  },
  {
    title: 'You usually need two full-time semesters first',
    body: 'Cornell asks for one academic year of full-time enrollment before you apply. Some graduate programs and transfer students have exceptions.',
  },
  {
    title: 'During a semester, the limit is 20 hours a week',
    body: 'Full-time CPT is for summer and winter breaks. In fall and spring it takes a leave of absence for a required internship. Twelve months or more of full-time CPT ends your OPT.',
  },
  {
    title: 'The course comes during or right after the work',
    body: 'If your CPT is tied to a course, a summer internship usually goes with a course the following fall. It can’t be one you have already taken.',
  },
  {
    title: 'It covers one employer and one set of dates',
    body: 'If the employer, address or dates change, go back to International Services before you keep working.',
  },
];
