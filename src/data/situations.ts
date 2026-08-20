import type { Situation } from '../types';

export const SITUATIONS: Situation[] = [
  {
    id: 'internship-offer',
    title: 'I received an internship offer',
    description:
      'Understand what CPT is, check your offer letter, and prepare everything your university will ask for.',
    status: 'available',
    route: '/profile',
  },
  {
    id: 'travel',
    title: 'I need to travel internationally',
    description: 'Know which documents need to be current before you leave and before you return.',
    status: 'coming-soon',
  },
  {
    id: 'graduation',
    title: 'I am preparing for graduation',
    description: 'See what changes at graduation and what has deadlines attached to it.',
    status: 'coming-soon',
  },
  {
    id: 'university-process',
    title: 'I need help with a university process',
    description: 'Walk through registration, enrollment, and other university requests step by step.',
    status: 'coming-soon',
  },
];
