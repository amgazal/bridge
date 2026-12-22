import { Fragment } from 'react';
import { CheckIcon } from './Icon';

export interface Step {
  id: string;
  label: string;
}

export function StepProgress({ steps, currentId }: { steps: Step[]; currentId: string }) {
  const currentIndex = steps.findIndex((step) => step.id === currentId);

  return (
    <nav className="steps" aria-label="Setup progress">
      {steps.map((step, index) => {
        const state =
          index < currentIndex ? 'complete' : index === currentIndex ? 'current' : 'upcoming';
        return (
          <Fragment key={step.id}>
            {index > 0 ? <span className="steps__line" aria-hidden="true" /> : null}
            <span
              className="steps__item"
              aria-current={state === 'current' ? 'step' : undefined}
              data-state={state}
            >
              <span className="steps__dot" aria-hidden="true">
                {state === 'complete' ? <CheckIcon size={11} /> : index + 1}
              </span>
              <span className="steps__label">
                {step.label}
                {state === 'current' ? (
                  <span className="visually-hidden"> (current step)</span>
                ) : null}
              </span>
            </span>
          </Fragment>
        );
      })}
    </nav>
  );
}
