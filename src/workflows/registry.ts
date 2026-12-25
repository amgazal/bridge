import { LINKS } from '../rules/cornell';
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
    title: 'Work',
    description: 'Jobs, internships, and the permission that has to come first.',
  },
];

export const WORKFLOWS: WorkflowDefinition[] = [cptWorkflow, campusJobWorkflow, optWorkflow];

/**
 * Things students ask about that Bridge has no journey for. Sending them to the
 * right official page is more use than a card that says "coming soon".
 */
export const OFFICIAL_PAGES: { title: string; description: string; url: string }[] = [
  {
    title: 'Traveling and coming back',
    description: 'Travel signatures, and what you need to re-enter the U.S.',
    url: LINKS.travel,
  },
  {
    title: 'Dropping a class or changing enrollment',
    description: 'Keeping full-time status, reduced course loads, and extending your I-20.',
    url: LINKS.status,
  },
  {
    title: 'Taking a leave of absence',
    description: 'What a leave does to your status, and how to return.',
    url: LINKS.leave,
  },
  {
    title: 'Filing U.S. taxes',
    description: 'Who has to file, which forms, and the software Cornell provides.',
    url: LINKS.taxes,
  },
  {
    title: 'Something else, or something urgent',
    description: 'Contact an immigration adviser at International Services.',
    url: LINKS.advice,
  },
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

export const DEFAULT_WORKFLOW_ID: WorkflowId = 'cpt';
