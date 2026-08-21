import type { PathwayStage, WorkflowDefinition, WorkflowStage } from '../types';

const AUTHORITIES = [
  {
    id: 'cornell-iss',
    label: 'Cornell Office of Global Learning — International Services',
    shortLabel: 'Cornell',
    kind: 'university' as const,
    decides:
      'How the federal on-campus employment rules apply to your record, and what documentation Cornell needs from you.',
  },
  {
    id: 'ssa',
    label: 'U.S. Social Security Administration',
    shortLabel: 'SSA',
    kind: 'government' as const,
    decides: 'Whether a Social Security number is issued to you, and when.',
  },
  {
    id: 'hiring-department',
    label: 'Your hiring department and university HR',
    shortLabel: 'Department / HR',
    kind: 'employer' as const,
    decides: 'The offer, your start date, and which onboarding paperwork you complete.',
  },
];

const STAGES: WorkflowStage[] = [
  {
    id: 'job-offer',
    title: 'Job offer',
    summary: 'A campus department has offered you a position and given you the details in writing.',
    owner: 'employer',
    authorityId: 'hiring-department',
    requiresAuthorityDecision: false,
  },
  {
    id: 'understand-rules',
    title: 'Understand employment rules',
    summary:
      'Federal rules limit on-campus work, and the limits differ during terms and breaks. Know them before you agree to a schedule.',
    owner: 'you',
    requiresAuthorityDecision: false,
  },
  {
    id: 'ssn-needs',
    title: 'Determine SSN needs',
    summary:
      'Getting paid generally requires a Social Security number. Applying has its own sequence and timing.',
    owner: 'you',
    authorityId: 'ssa',
    requiresAuthorityDecision: true,
  },
  {
    id: 'employer-documents',
    title: 'Prepare employer documents',
    summary:
      'Gather what your department and the university will ask for so onboarding is not delayed.',
    owner: 'you',
    requiresAuthorityDecision: false,
  },
  {
    id: 'onboarding',
    title: 'Complete employer onboarding',
    summary: 'Employment eligibility verification and payroll setup, handled by university HR.',
    owner: 'authority',
    authorityId: 'hiring-department',
    requiresAuthorityDecision: true,
  },
  {
    id: 'begin-work',
    title: 'Begin work',
    summary:
      'Start only once HR has completed employment verification and your department confirms you are cleared.',
    owner: 'you',
    requiresAuthorityDecision: false,
  },
];

/** Static illustration of the journey — no engine is wired up yet. */
const PREVIEW_STAGES: PathwayStage[] = STAGES.map((stage, index) => ({
  ...stage,
  status: index === 0 ? 'complete' : index === 1 ? 'current' : 'upcoming',
  detail:
    index === 0
      ? 'Example: a 10 hrs/week position with the university library.'
      : index === 1
        ? 'Hour limits during the academic year are the thing students most often get wrong.'
        : stage.requiresAuthorityDecision
          ? 'Decided by someone outside Bridge.'
          : 'Available once the earlier stages are done.',
}));

export const campusJobWorkflow: WorkflowDefinition = {
  id: 'campus-job',
  title: 'I’m starting an on-campus job',
  navTitle: 'On-campus job',
  description:
    'Understand hour limits, work out whether you need a Social Security number, and get through onboarding without delays.',
  tagline: 'On-campus employment',
  categoryId: 'work-career',
  status: 'preview',
  entryRoute: '/journeys/campus-job',
  previewNote:
    'This journey is a preview. The pathway, responsibilities, and trust model are real, but the guided tools are not built yet — so Bridge cannot check documents or track your progress here.',
  stages: STAGES,
  authorities: AUTHORITIES,
  requirements: [
    {
      id: 'offer-details',
      label: 'Written offer details from your department',
      description: 'Position, supervisor, hours per week, pay rate, and start date.',
      trust: 'student-provided',
      necessity: 'core',
    },
    {
      id: 'hour-limits',
      label: 'Weekly hour limits',
      description:
        'Federal rules — not university policy — cap on-campus work during the academic year, with different rules for breaks. Cornell confirms how the cap applies to your status and enrollment.',
      trust: 'authority-confirms',
      authorityId: 'cornell-iss',
      necessity: 'core',
    },
    {
      id: 'ssn-eligibility',
      label: 'Social Security number',
      description:
        'Whether you can apply, and what supporting letters you need, depends on your employment and status. Bridge does not determine SSN eligibility.',
      trust: 'authority-confirms',
      authorityId: 'ssa',
      necessity: 'core',
    },
    {
      id: 'i9-documents',
      label: 'Employment eligibility documents',
      description:
        'Every U.S. employer is federally required to verify identity and work authorization. University HR — not Cornell’s international office — carries this out, usually on or before your first day.',
      trust: 'authority-confirms',
      authorityId: 'hiring-department',
      necessity: 'core',
    },
  ],
  sources: [
    {
      id: 'cornell-iss-employment',
      label: 'Cornell Office of Global Learning — International Services',
      detail:
        'Cornell’s guidance on employment for international students: required letters, and what Cornell asks of you. Open the International Services section for on-campus employment.',
      url: 'https://global.cornell.edu',
    },
    {
      id: 'dhs-study-in-the-states',
      label: 'Study in the States — U.S. Department of Homeland Security',
      detail:
        'The federal source for the on-campus employment rules and hour limits that apply to F-1 students. These are set federally, not by your university.',
      url: 'https://studyinthestates.dhs.gov',
    },
    {
      id: 'ssa-guidance',
      label: 'U.S. Social Security Administration',
      detail: 'The authoritative source for who may apply for an SSN and what evidence is required.',
      url: 'https://www.ssa.gov',
    },
  ],
  tools: [],
  understand: {
    title: 'What to understand first',
    description: 'The parts of on-campus employment that catch students out.',
    points: [
      {
        title: 'Hour limits are set federally, not by your university',
        body: 'Federal rules cap on-campus work while classes are in session, and the cap applies across all your campus jobs combined — not per job. Your university confirms how it applies to you; it cannot raise it.',
      },
      {
        title: 'A job offer is not the same as being cleared to work',
        body: 'Federal law requires every employer to verify your identity and work authorization before you start. University HR handles that step, and agreeing to a start date before it is a common mistake.',
      },
      {
        title: 'An SSN is for payroll, not permission',
        body: 'A Social Security number lets you be paid and taxed correctly. It is not work authorization, and applying usually requires a job offer first.',
      },
      {
        title: 'Three different authorities are involved',
        body: 'Your university confirms how the rules apply to your record, the SSA decides on a Social Security number, and your hiring department and HR handle the offer and onboarding. None of those decisions belongs to Bridge.',
      },
    ],
  },
  preview: {
    stages: PREVIEW_STAGES,
    nextAction: {
      id: 'campus-job-preview',
      title: 'Confirm your weekly hour limit before you agree to a schedule',
      description:
        'In a built version of this journey, Bridge would compare the hours in your offer against the federal cap that applies to you — as your university confirms it — and flag a conflict before you sign anything.',
      tone: 'action',
      trust: 'authority-confirms',
      authorityId: 'cornell-iss',
      why: 'Exceeding the limit is a status problem, and it is far easier to renegotiate hours before you accept than after.',
    },
  },
};
