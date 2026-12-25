import { LINKS } from '../../rules/cornell';
import type { WorkflowDefinition } from '../types';

export const campusJobWorkflow: WorkflowDefinition = {
  id: 'campus-job',
  title: 'I’m starting an on-campus job',
  navTitle: 'On-campus job',
  description: 'Check your weekly hours, get a Social Security number, and finish the hiring paperwork in order.',
  tagline: 'On-campus work',
  categoryId: 'work-career',
  status: 'guide',
  entryRoute: '/journeys/campus-job',
  guideNote:
    'This guide is for F-1 students. It checks your hours and explains the steps, but it doesn’t track your progress. J-1 students need a letter from International Services before starting any campus job.',
  stages: [
    {
      id: 'offer',
      title: 'Get the job details in writing',
      summary: 'Position, supervisor, hours per week, pay and start date. The job has to be for Cornell and paid by Cornell.',
      owner: 'employer',
      authorityId: 'department',
      requiresAuthorityDecision: false,
    },
    {
      id: 'hours',
      title: 'Check your weekly hours',
      summary: 'While classes are in session, all your campus jobs together can’t go over 20 hours in any week.',
      owner: 'you',
      requiresAuthorityDecision: false,
    },
    {
      id: 'letters',
      title: 'Collect your two letters',
      summary: 'A letter from your department, and a Social Security eligibility letter from International Services. Theirs is only good for 30 days.',
      owner: 'authority',
      authorityId: 'cornell-iss',
      requiresAuthorityDecision: true,
    },
    {
      id: 'ssn',
      title: 'Apply for a Social Security number',
      summary: 'Start the application online, then take your original documents to a Social Security office within 45 days. The card can take three weeks.',
      owner: 'authority',
      authorityId: 'ssa',
      requiresAuthorityDecision: true,
    },
    {
      id: 'i9',
      title: 'Complete Form I-9',
      summary: 'Your department does this with you after you’re hired and before you start. It proves you’re allowed to work.',
      owner: 'authority',
      authorityId: 'department',
      requiresAuthorityDecision: true,
    },
    {
      id: 'start',
      title: 'Start work',
      summary: 'Once your department says you’re cleared. Keep your own record of the hours you work each week.',
      owner: 'you',
      requiresAuthorityDecision: false,
    },
  ],
  authorities: [
    {
      id: 'cornell-iss',
      label: 'Cornell International Services',
      shortLabel: 'Cornell',
      kind: 'university',
      decides: 'How the work rules apply to you, and whether you qualify for a Social Security letter.',
    },
    {
      id: 'ssa',
      label: 'U.S. Social Security Administration',
      shortLabel: 'Social Security',
      kind: 'government',
      decides: 'Whether you get a Social Security number, and when.',
    },
    {
      id: 'department',
      label: 'Your hiring department',
      shortLabel: 'Department',
      kind: 'employer',
      decides: 'The offer, your start date, and when your hiring paperwork is complete.',
    },
  ],
  requirements: [],
  sources: [
    {
      id: 'cornell-campus',
      label: 'On-campus work, Cornell International Services',
      detail: 'Hours during semesters and breaks, and the rules for F-1 and J-1 students.',
      url: LINKS.campusWork,
    },
    {
      id: 'cornell-ssn',
      label: 'Applying for a Social Security number, Cornell International Services',
      detail: 'Who qualifies, the documents to bring, and where the Ithaca office is.',
      url: LINKS.ssn,
    },
    {
      id: 'ssa',
      label: 'First-time application, Social Security Administration',
      detail: 'The online application you start before your office visit.',
      url: LINKS.ssa,
    },
  ],
  tools: [],
  understand: {
    title: 'What to know first',
    description: 'The parts of campus work that catch people out.',
    points: [
      {
        title: 'The 20 hours cover every job you have',
        body: 'Two jobs at 12 hours each is 24, which is over the limit. Going over even once is a status violation. If it happens, contact International Services straight away.',
      },
      {
        title: 'Breaks are different',
        body: 'You can work full time in summer and winter if you’re not registered for classes. If you have finals, wait until the last one is over.',
      },
      {
        title: 'A Social Security number isn’t permission to work',
        body: 'It’s for reporting your pay. Your F-1 status is what lets you work on campus.',
      },
      {
        title: 'It stops when you finish your degree',
        body: 'Campus work also stops if you take a leave of absence or your I-20 expires.',
      },
    ],
  },
};
