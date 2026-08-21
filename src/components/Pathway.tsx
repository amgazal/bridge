import { Badge, type BadgeTone } from './Badge';
import { LinkButton } from './Button';
import { CheckIcon } from './Icon';
import type { PathwayStage, StageStatus, WorkflowDefinition } from '../workflows/types';
import { findAuthority } from '../workflows/types';

const STATUS_TONE: Record<StageStatus, BadgeTone> = {
  complete: 'ok',
  current: 'brand',
  upcoming: 'neutral',
  'needs-attention': 'warn',
};

const STATUS_LABEL: Record<StageStatus, string> = {
  complete: 'Completed',
  current: 'Current',
  upcoming: 'Upcoming',
  'needs-attention': 'Needs attention',
};

const LEGEND = [
  { className: 'legend-swatch--complete', label: 'Completed' },
  { className: 'legend-swatch--current', label: 'Current' },
  { className: 'legend-swatch--attention', label: 'Needs attention' },
  { className: '', label: 'Upcoming' },
  { className: 'legend-swatch--approval', label: 'Requires authority decision' },
];

function StageItem({
  stage,
  index,
  workflow,
}: {
  stage: PathwayStage;
  index: number;
  workflow: WorkflowDefinition;
}) {
  const authority = findAuthority(workflow, stage.authorityId);

  return (
    <li className="stage" data-status={stage.status} data-approval={stage.requiresAuthorityDecision}>
      <span className="stage__marker" aria-hidden="true">
        {stage.status === 'complete' ? <CheckIcon size={14} /> : index + 1}
      </span>

      <div className="stage__card">
        <div className="stage__head">
          <h3 className="stage__title">{stage.title}</h3>
          <div className="stage__badges">
            <Badge tone={STATUS_TONE[stage.status]}>{STATUS_LABEL[stage.status]}</Badge>
            {stage.requiresAuthorityDecision ? (
              <Badge tone="warn" dot>
                {authority ? `${authority.shortLabel} decides` : 'Authority decides'}
              </Badge>
            ) : (
              <Badge tone="neutral">
                {stage.owner === 'you' ? 'You' : (authority?.shortLabel ?? 'You')}
              </Badge>
            )}
          </div>
        </div>

        <p className="stage__summary">{stage.summary}</p>

        {stage.requiresAuthorityDecision && authority ? (
          <p className="stage__authority">{authority.decides}</p>
        ) : null}

        <div className="stage__detail">
          <span className="stage__detail-text">{stage.detail}</span>
          {stage.action ? (
            <LinkButton to={stage.action.to} variant="secondary" size="sm">
              {stage.action.label}
            </LinkButton>
          ) : null}
        </div>
      </div>
    </li>
  );
}

interface PathwayProps {
  stages: PathwayStage[];
  workflow: WorkflowDefinition;
  showLegend?: boolean;
}

/** Renders any workflow's journey. Nothing here is CPT-specific. */
export function Pathway({ stages, workflow, showLegend = true }: PathwayProps) {
  return (
    <div className="journey">
      {showLegend ? (
        <div className="journey__legend">
          {LEGEND.map((item) => (
            <span className="journey__legend-item" key={item.label}>
              <span className={`legend-swatch ${item.className}`} />
              {item.label}
            </span>
          ))}
        </div>
      ) : null}

      <ol>
        {stages.map((stage, index) => (
          <StageItem key={stage.id} stage={stage} index={index} workflow={workflow} />
        ))}
      </ol>
    </div>
  );
}
