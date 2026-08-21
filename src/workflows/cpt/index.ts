import type { WorkflowDefinition } from '../types';
import {
  CPT_AUTHORITIES,
  CPT_REQUIREMENTS,
  CPT_SOURCES,
  CPT_STAGES,
  CPT_TOOLS,
  CPT_UNDERSTAND_POINTS,
} from './definition';
import { cptEngine } from './engine';

export const cptWorkflow: WorkflowDefinition = {
  id: 'cpt',
  title: 'I received an internship offer',
  navTitle: 'Internship / CPT',
  description:
    'Understand Curricular Practical Training, check your offer letter, and prepare everything Cornell will ask for.',
  tagline: 'Curricular Practical Training',
  categoryId: 'work-career',
  status: 'available',
  entryRoute: '/profile',
  stages: CPT_STAGES,
  authorities: CPT_AUTHORITIES,
  requirements: CPT_REQUIREMENTS,
  sources: CPT_SOURCES,
  tools: CPT_TOOLS,
  understand: {
    title: 'What CPT actually requires',
    description:
      'Six things students most often learn too late. Read these before you request anything.',
    points: CPT_UNDERSTAND_POINTS,
  },
  engine: cptEngine,
};

export { CPT_WORKSHEET_SECTIONS, CPT_SECTION_OFFSETS } from './worksheet';
