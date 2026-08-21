import { LinkButton } from './Button';
import { CheckIcon, InfoIcon, SparkIcon } from './Icon';
import { TrustBadge } from './TrustBadge';
import type { NextAction as NextActionData, WorkflowDefinition } from '../workflows/types';
import { findAuthority } from '../workflows/types';

const LABEL: Record<NextActionData['tone'], string> = {
  action: 'Your next action',
  waiting: 'Your next action · needs an authority',
  done: 'Your next action · final step',
};

const ICON: Record<NextActionData['tone'], typeof SparkIcon> = {
  action: SparkIcon,
  waiting: InfoIcon,
  done: CheckIcon,
};

interface NextActionProps {
  action: NextActionData;
  workflow: WorkflowDefinition;
  /** Preview journeys show an illustrative action, not a live one. */
  illustrative?: boolean;
}

export function NextActionCard({ action, workflow, illustrative }: NextActionProps) {
  const Icon = ICON[action.tone];
  const authority = findAuthority(workflow, action.authorityId);

  return (
    <section
      className={`next-action${action.tone !== 'action' ? ` next-action--${action.tone}` : ''}`}
      aria-labelledby="next-action-title"
    >
      <div className="next-action__body">
        <div className="next-action__meta">
          <p className="next-action__label">
            <Icon size={13} />
            {illustrative ? 'Example next action' : LABEL[action.tone]}
          </p>
          <TrustBadge level={action.trust} authority={authority?.shortLabel} />
        </div>

        <h2 className="next-action__title" id="next-action-title">
          {action.title}
        </h2>
        <p className="next-action__description">{action.description}</p>
        <p className="next-action__why">
          <strong>Why this matters:</strong> {action.why}
        </p>
      </div>

      {action.cta ? (
        <div className="next-action__cta">
          <LinkButton to={action.cta.to} withArrow>
            {action.cta.label}
          </LinkButton>
        </div>
      ) : null}
    </section>
  );
}
