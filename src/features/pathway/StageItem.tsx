import { Badge, StageStatusBadge } from '../../components/Badge';
import { LinkButton } from '../../components/Button';
import { CheckIcon } from '../../components/Icon';
import type { PathwayStage } from '../../types';

const OWNER_LABEL: Record<PathwayStage['owner'], string> = {
  you: 'You',
  employer: 'Your employer',
  cornell: 'Cornell',
};

export function StageItem({ stage, index }: { stage: PathwayStage; index: number }) {
  return (
    <li
      className="stage"
      data-status={stage.status}
      data-approval={stage.requiresHumanApproval}
    >
      <span className="stage__marker" aria-hidden="true">
        {stage.status === 'complete' ? <CheckIcon size={14} /> : index + 1}
      </span>

      <div className="stage__card">
        <div className="stage__head">
          <h3 className="stage__title">{stage.title}</h3>
          <div className="stage__badges">
            <StageStatusBadge status={stage.status} />
            {stage.requiresHumanApproval ? (
              <Badge tone="brand">Requires human approval</Badge>
            ) : (
              <Badge tone="neutral">{OWNER_LABEL[stage.owner]}</Badge>
            )}
          </div>
        </div>

        <p className="stage__summary">{stage.summary}</p>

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
