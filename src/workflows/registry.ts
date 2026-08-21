import { campusJobWorkflow } from './campus-job';
import { cptWorkflow } from './cpt';
import { optWorkflow } from './opt';
import type {
  WorkflowCategory,
  WorkflowCategoryId,
  WorkflowDefinition,
  WorkflowId,
} from './types';

export const WORKFLOW_CATEGORIES: WorkflowCategory[] = [
  {
    id: 'work-career',
    title: 'Work & career',
    description: 'Jobs, internships, and the authorizations that have to come first.',
  },
  {
    id: 'travel-status',
    title: 'Travel & status',
    description: 'Leaving the country, coming back, and keeping your documents current.',
  },
  {
    id: 'money-taxes',
    title: 'Money & taxes',
    description: 'U.S. tax obligations and the documents that arrive without explanation.',
  },
  {
    id: 'college-life',
    title: 'College life',
    description: 'Enrollment, leave, and the university processes nobody explains.',
  },
];

/**
 * Catalogued journeys with no implementation yet. They exist so the catalog
 * reflects the real scope of the product rather than only what is built.
 */
function listing(
  id: WorkflowId,
  categoryId: WorkflowCategoryId,
  title: string,
  description: string,
): WorkflowDefinition {
  return {
    id,
    title,
    navTitle: title,
    description,
    categoryId,
    status: 'coming-soon',
    entryRoute: '/journeys',
    stages: [],
    authorities: [],
    requirements: [],
    sources: [],
    tools: [],
  };
}

export const WORKFLOWS: WorkflowDefinition[] = [
  cptWorkflow,
  campusJobWorkflow,
  optWorkflow,
  listing(
    'graduation',
    'work-career',
    'I’m preparing for graduation',
    'See what changes at graduation and which deadlines attach to your program end date.',
  ),
  listing(
    'travel',
    'travel-status',
    'I’m traveling internationally',
    'Know which documents need to be current before you leave and before you return.',
  ),
  listing(
    'document-update',
    'travel-status',
    'I need to update an immigration document',
    'Corrections, extensions, and replacements, in the order they have to happen.',
  ),
  listing(
    'taxes-first-time',
    'money-taxes',
    'I’m filing U.S. taxes for the first time',
    'Understand what you may be required to file and what to gather. Bridge never prepares or submits a return.',
  ),
  listing(
    'tax-document',
    'money-taxes',
    'I need help understanding a tax document',
    'Work out what a form you received actually is and what, if anything, it asks of you.',
  ),
  listing(
    'enrollment-change',
    'college-life',
    'I’m considering changing my enrollment',
    'Dropping below full time has consequences worth understanding before you act.',
  ),
  listing(
    'leave-of-absence',
    'college-life',
    'I’m taking a leave of absence',
    'What a leave means for your status, your documents, and your return.',
  ),
  listing(
    'university-process',
    'college-life',
    'I need help navigating a university process',
    'Walk through an unfamiliar university request step by step.',
  ),
];

const BY_ID = new Map(WORKFLOWS.map((workflow) => [workflow.id, workflow]));

export function getWorkflow(id: WorkflowId | string | null | undefined) {
  if (!id) return undefined;
  return BY_ID.get(id as WorkflowId);
}

export function getCategory(id: WorkflowCategoryId) {
  return WORKFLOW_CATEGORIES.find((category) => category.id === id);
}

export function workflowsInCategory(id: WorkflowCategoryId) {
  return WORKFLOWS.filter((workflow) => workflow.categoryId === id);
}

/** Journeys a student can actually open. */
export function openableWorkflows() {
  return WORKFLOWS.filter((workflow) => workflow.status !== 'coming-soon');
}

export const DEFAULT_WORKFLOW_ID: WorkflowId = 'cpt';
