import { LINKS } from '../../rules/cornell';
import type { WorkflowDefinition } from '../types';

export const optWorkflow: WorkflowDefinition = {
  id: 'opt',
  title: 'I’m preparing for OPT',
  navTitle: 'OPT',
  description:
    'Work out the exact dates you can apply between, and what to do in which order.',
  tagline: 'Optional Practical Training',
  categoryId: 'work-career',
  status: 'guide',
  entryRoute: '/journeys/opt',
  guideNote:
    'This guide is for OPT after you graduate. It works out your dates and explains the steps, but it doesn’t track your progress or file anything for you.',
  stages: [
    {
      id: 'end-date',
      title: 'Confirm your program end date',
      summary: 'It’s on page 1 of your I-20. Every OPT date is counted from it, so ask International Services if it looks wrong.',
      owner: 'you',
      requiresAuthorityDecision: false,
    },
    {
      id: 'start-date',
      title: 'Choose your OPT start date',
      summary: 'Any day within 60 days after your program end date. You can’t change it once you’ve applied.',
      owner: 'you',
      requiresAuthorityDecision: false,
    },
    {
      id: 'opt-i20',
      title: 'Request your OPT I-20 in myStatus',
      summary: 'You can ask up to 90 days before your program ends. Cornell charges a service fee and says to allow five business days.',
      owner: 'authority',
      authorityId: 'cornell-iss',
      requiresAuthorityDecision: true,
    },
    {
      id: 'file',
      title: 'File Form I-765 with USCIS',
      summary: 'Do this from inside the U.S. USCIS has to receive it within 30 days of your OPT I-20, and no later than 60 days after your program ends.',
      owner: 'you',
      authorityId: 'uscis',
      requiresAuthorityDecision: false,
    },
    {
      id: 'wait',
      title: 'Wait for your work card',
      summary: 'Cornell says USCIS can take up to about three months. You can’t work until the card (EAD) arrives and its start date has come.',
      owner: 'authority',
      authorityId: 'uscis',
      requiresAuthorityDecision: true,
    },
    {
      id: 'report',
      title: 'Report your job',
      summary: 'Tell International Services about your employer and address. You can be without a job for no more than 90 days in total.',
      owner: 'you',
      authorityId: 'cornell-iss',
      requiresAuthorityDecision: false,
    },
  ],
  authorities: [
    {
      id: 'cornell-iss',
      label: 'Cornell International Services',
      shortLabel: 'Cornell',
      kind: 'university',
      decides: 'Whether to recommend you for OPT and issue the I-20 you need to apply.',
    },
    {
      id: 'uscis',
      label: 'U.S. Citizenship and Immigration Services',
      shortLabel: 'USCIS',
      kind: 'government',
      decides: 'Whether your application is approved, and the dates on your work card.',
    },
  ],
  requirements: [],
  sources: [
    {
      id: 'cornell-opt',
      label: 'F-1 OPT, Cornell International Services',
      detail: 'Cornell’s steps, fees and deadlines, with videos for each part of the form.',
      url: LINKS.opt,
    },
    {
      id: 'uscis-i765',
      label: 'Form I-765, USCIS',
      detail: 'The application itself, with the current edition and filing instructions.',
      url: LINKS.uscisI765,
    },
    {
      id: 'uscis-fees',
      label: 'Filing fees, USCIS',
      detail: 'Fees change. Check this page on the day you file.',
      url: LINKS.uscisFees,
    },
  ],
  tools: [],
  understand: {
    title: 'What to know first',
    description: 'Most OPT problems are about timing.',
    points: [
      {
        title: 'You don’t need a job offer to apply',
        body: 'You can apply before you’ve found anything. The work you do later has to relate to your degree, for at least 20 hours a week.',
      },
      {
        title: 'Two deadlines run at once',
        body: 'USCIS has to receive your form within 30 days of your OPT I-20 and within 60 days of your program end date. Whichever comes first is the one that counts.',
      },
      {
        title: 'Leaving the country can end it',
        body: 'If you leave the U.S. after your program ends and haven’t applied, you can’t apply from abroad. Apply before you travel.',
      },
      {
        title: 'You get 12 months for each degree level',
        body: 'Any OPT you used while studying is taken off that. Some science, technology, engineering and math degrees can add 24 months.',
      },
    ],
  },
};
