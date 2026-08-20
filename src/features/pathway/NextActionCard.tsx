import { LinkButton } from '../../components/Button';
import { CheckIcon, InfoIcon, SparkIcon } from '../../components/Icon';
import type { NextAction } from '../../types';
import './pathway.css';

const LABEL: Record<NextAction['tone'], string> = {
  action: 'Your next action',
  waiting: 'Your next action · needs Cornell',
  done: 'Your next action · final step',
};

const ICON: Record<NextAction['tone'], typeof SparkIcon> = {
  action: SparkIcon,
  waiting: InfoIcon,
  done: CheckIcon,
};

export function NextActionCard({ action }: { action: NextAction }) {
  const Icon = ICON[action.tone];

  return (
    <section
      className={`next-action${action.tone !== 'action' ? ` next-action--${action.tone}` : ''}`}
      aria-labelledby="next-action-title"
    >
      <div>
        <p className="next-action__label">
          <Icon size={13} />
          {LABEL[action.tone]}
        </p>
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
