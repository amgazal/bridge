import { Link } from 'react-router-dom';
import { Badge, type BadgeTone } from './Badge';
import { ArrowRightIcon } from './Icon';
import type { AvailabilityStatus, WorkflowDefinition } from '../workflows/types';

const STATUS: Record<AvailabilityStatus, { label: string; tone: BadgeTone }> = {
  available: { label: 'Available', tone: 'ok' },
  preview: { label: 'Preview', tone: 'brand' },
  'coming-soon': { label: 'Coming soon', tone: 'neutral' },
};

export function WorkflowCard({
  workflow,
  onOpen,
}: {
  workflow: WorkflowDefinition;
  onOpen?: (workflow: WorkflowDefinition) => void;
}) {
  const status = STATUS[workflow.status];
  const disabled = workflow.status === 'coming-soon';

  const inner = (
    <>
      <span className="workflow-card__text">
        <span className="workflow-card__title">{workflow.title}</span>
        <span className="workflow-card__body">{workflow.description}</span>
      </span>
      <span className="workflow-card__aside">
        <Badge tone={status.tone} dot={workflow.status !== 'coming-soon'}>
          {status.label}
        </Badge>
        {!disabled ? <ArrowRightIcon /> : null}
      </span>
    </>
  );

  if (disabled) {
    return (
      <div className="workflow-card workflow-card--disabled" aria-disabled="true">
        {inner}
      </div>
    );
  }

  return (
    <Link
      to={workflow.entryRoute}
      className="workflow-card"
      onClick={() => onOpen?.(workflow)}
    >
      {inner}
    </Link>
  );
}
