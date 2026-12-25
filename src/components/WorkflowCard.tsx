import { Link } from 'react-router-dom';
import { ArrowRightIcon } from './Icon';
import type { WorkflowDefinition } from '../workflows/types';

const KIND = {
  available: 'Tracks your progress',
  guide: 'Guide and calculator',
} as const;

export function WorkflowCard({
  workflow,
  onOpen,
}: {
  workflow: WorkflowDefinition;
  onOpen?: (workflow: WorkflowDefinition) => void;
}) {
  return (
    <Link to={workflow.entryRoute} className="workflow-card" onClick={() => onOpen?.(workflow)}>
      <span className="workflow-card__text">
        <span className="workflow-card__title">{workflow.title}</span>
        <span className="workflow-card__body">{workflow.description}</span>
        <span className="workflow-card__kind">{KIND[workflow.status]}</span>
      </span>
      <ArrowRightIcon className="workflow-card__arrow" />
    </Link>
  );
}
