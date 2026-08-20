import type { PathwayStageDefinition } from '../types';

/**
 * The CPT journey as a student experiences it. Bridge can help with the first
 * four stages. The last four belong to Cornell — Bridge only reflects them.
 */
export const PATHWAY_STAGES: PathwayStageDefinition[] = [
  {
    id: 'offer-received',
    title: 'Offer received',
    summary: 'You have a written internship offer with dates, hours, and duties.',
    owner: 'employer',
    requiresHumanApproval: false,
  },
  {
    id: 'review-requirements',
    title: 'Review CPT requirements',
    summary: 'Understand what CPT is and what has to be true before you request it.',
    owner: 'you',
    requiresHumanApproval: false,
  },
  {
    id: 'check-offer-letter',
    title: 'Check offer letter',
    summary: 'Confirm your letter contains the details a CPT request is built from.',
    owner: 'you',
    requiresHumanApproval: false,
  },
  {
    id: 'prepare-request',
    title: 'Prepare university request',
    summary: 'Gather your answers so Cornell’s official request takes minutes, not days.',
    owner: 'you',
    requiresHumanApproval: false,
  },
  {
    id: 'academic-review',
    title: 'Academic / adviser review',
    summary: 'Your academic adviser confirms the internship’s connection to your program.',
    owner: 'cornell',
    requiresHumanApproval: true,
  },
  {
    id: 'iss-review',
    title: 'International Services review',
    summary: 'Cornell’s international student office reviews your request and decides.',
    owner: 'cornell',
    requiresHumanApproval: true,
  },
  {
    id: 'authorization',
    title: 'Receive authorization',
    summary: 'If approved, Cornell issues the document that reflects the authorization.',
    owner: 'cornell',
    requiresHumanApproval: true,
  },
  {
    id: 'begin-internship',
    title: 'Begin internship',
    summary: 'Start work only on or after the authorized start date.',
    owner: 'you',
    requiresHumanApproval: false,
  },
];

/** Plain-language orientation shown on the "Review CPT requirements" stage. */
export const CPT_REQUIREMENT_POINTS: { title: string; body: string }[] = [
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
    body: 'Most F-1 students are expected to have completed a period of full-time enrollment before CPT. The exact rule depends on your program, and Cornell confirms whether you meet it.',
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
