import type { PathwayStage, WorkflowDefinition, WorkflowStage } from '../types';

const AUTHORITIES = [
  {
    id: 'cornell-iss',
    label: 'Cornell Office of Global Learning — International Services',
    shortLabel: 'Cornell',
    kind: 'university' as const,
    decides: 'Whether to issue an OPT recommendation and an updated I-20.',
  },
  {
    id: 'uscis',
    label: 'U.S. Citizenship and Immigration Services',
    shortLabel: 'USCIS',
    kind: 'government' as const,
    decides: 'Whether your application is approved and what dates your authorization carries.',
  },
];

const STAGES: WorkflowStage[] = [
  {
    id: 'graduation-approaching',
    title: 'Graduation approaching',
    summary: 'Your program end date is what the entire OPT timeline is measured from.',
    owner: 'you',
    requiresAuthorityDecision: false,
  },
  {
    id: 'understand-timing',
    title: 'Understand OPT timing',
    summary:
      'There is a window in which an application can be filed. Filing outside it is the most costly mistake in this process.',
    owner: 'you',
    requiresAuthorityDecision: false,
  },
  {
    id: 'university-recommendation',
    title: 'Prepare university recommendation',
    summary: 'Cornell reviews your request and issues an I-20 with an OPT recommendation.',
    owner: 'authority',
    authorityId: 'cornell-iss',
    requiresAuthorityDecision: true,
  },
  {
    id: 'gather-materials',
    title: 'Gather application materials',
    summary: 'Assemble the documents and evidence the application requires, and check them early.',
    owner: 'you',
    requiresAuthorityDecision: false,
  },
  {
    id: 'government-application',
    title: 'Prepare government application',
    summary: 'Complete and file the application with the government. You file it — Bridge does not.',
    owner: 'you',
    authorityId: 'uscis',
    requiresAuthorityDecision: false,
  },
  {
    id: 'track-status',
    title: 'Track application status',
    summary: 'Processing takes months. Keep your receipt notice and monitor for requests.',
    owner: 'authority',
    authorityId: 'uscis',
    requiresAuthorityDecision: true,
  },
  {
    id: 'employment-reporting',
    title: 'Employment reporting',
    summary:
      'Once authorized, employment and address changes have to be reported within set deadlines.',
    owner: 'you',
    authorityId: 'cornell-iss',
    requiresAuthorityDecision: false,
  },
];

const PREVIEW_STAGES: PathwayStage[] = STAGES.map((stage, index) => ({
  ...stage,
  status: index === 0 ? 'complete' : index === 1 ? 'current' : 'upcoming',
  detail:
    index === 0
      ? 'Example: a program end date in May, which sets the whole filing window.'
      : index === 1
        ? 'The filing window opens and closes relative to your program end date.'
        : stage.requiresAuthorityDecision
          ? 'Decided by someone outside Bridge.'
          : 'Available once the earlier stages are done.',
}));

export const optWorkflow: WorkflowDefinition = {
  id: 'opt',
  title: 'I’m preparing for OPT',
  navTitle: 'OPT',
  description:
    'Understand the timing window, prepare your university recommendation, and assemble your application before the deadline pressure starts.',
  tagline: 'Optional Practical Training',
  categoryId: 'work-career',
  status: 'preview',
  entryRoute: '/journeys/opt',
  previewNote:
    'This journey is a preview. The pathway and trust model are real, but Bridge does not yet calculate your filing window, assess eligibility, or check your documents — and it will never file anything for you.',
  stages: STAGES,
  authorities: AUTHORITIES,
  requirements: [
    {
      id: 'program-end-date',
      label: 'Your official program end date',
      description:
        'The date on your I-20 — not your ceremony date. Every OPT deadline is measured from it.',
      trust: 'authority-confirms',
      authorityId: 'cornell-iss',
      necessity: 'core',
    },
    {
      id: 'filing-window',
      label: 'Your filing window',
      description:
        'The period in which an application may be filed. Bridge does not calculate this for you — Cornell confirms the dates that apply to your case.',
      trust: 'authority-confirms',
      authorityId: 'cornell-iss',
      necessity: 'core',
    },
    {
      id: 'opt-i20',
      label: 'I-20 with OPT recommendation',
      description: 'Issued by Cornell after they review your request. Required before you file.',
      trust: 'authority-confirms',
      authorityId: 'cornell-iss',
      necessity: 'core',
    },
    {
      id: 'application-package',
      label: 'Application materials',
      description:
        'Forms, fees, photos, and supporting evidence. Requirements change, so confirm the current list before assembling anything.',
      trust: 'authority-confirms',
      authorityId: 'uscis',
      necessity: 'core',
    },
    {
      id: 'reporting-obligations',
      label: 'Reporting obligations after approval',
      description:
        'Employer, address, and unemployment-day tracking, each with its own deadline.',
      trust: 'authority-confirms',
      authorityId: 'cornell-iss',
      necessity: 'core',
    },
  ],
  sources: [
    {
      id: 'cornell-iss-opt',
      label: 'Cornell International Services — OPT guidance',
      detail:
        'The authoritative source for Cornell’s recommendation process, workshops, and internal deadlines.',
    },
    {
      id: 'uscis-opt',
      label: 'U.S. Citizenship and Immigration Services',
      detail:
        'The authoritative source for the current application form, fee, filing addresses, and processing times. These change — always check before filing.',
    },
  ],
  tools: [],
  understand: {
    title: 'What to understand first',
    description: 'OPT is a timing problem before it is a paperwork problem.',
    points: [
      {
        title: 'Everything is measured from your program end date',
        body: 'Not your last exam and not your ceremony. The date on your I-20 is what counts, and getting it wrong shifts every other deadline.',
      },
      {
        title: 'The filing window opens and closes',
        body: 'Applications filed outside the permitted window are rejected. This is the single most expensive mistake in the process, and it is entirely avoidable.',
      },
      {
        title: 'Cornell goes first, the government goes second',
        body: 'You need an I-20 with an OPT recommendation from Cornell before you file. Cornell’s own turnaround has to be built into your timeline.',
      },
      {
        title: 'Processing takes months, not weeks',
        body: 'Plan your start date around realistic processing times, and never agree to an employment start date that assumes fast approval.',
      },
      {
        title: 'Obligations continue after approval',
        body: 'Reporting employment and address changes, and tracking unemployment days, are ongoing responsibilities with real consequences.',
      },
    ],
  },
  preview: {
    stages: PREVIEW_STAGES,
    nextAction: {
      id: 'opt-preview',
      title: 'Confirm your official program end date with Cornell',
      description:
        'In a built version of this journey, Bridge would take that date, show you the filing window Cornell confirms, and count backwards to when your recommendation request needs to be in.',
      tone: 'action',
      trust: 'authority-confirms',
      authorityId: 'cornell-iss',
      why: 'Every OPT deadline is derived from this one date, so an incorrect assumption here shifts everything else.',
    },
  },
};
