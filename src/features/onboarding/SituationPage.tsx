import { useNavigate } from 'react-router-dom';
import { AppShell, PageHeader } from '../../components/AppShell';
import { Badge } from '../../components/Badge';
import { ArrowRightIcon } from '../../components/Icon';
import { StepProgress } from '../../components/StepProgress';
import { TrustNote } from '../../components/TrustNote';
import { SITUATIONS } from '../../data/situations';
import { useBridge } from '../../hooks/useBridge';
import { SETUP_STEPS } from './steps';
import './onboarding.css';

export function SituationPage() {
  const { setSituation } = useBridge();
  const navigate = useNavigate();

  return (
    <AppShell showNav={false}>
      <div className="container container--narrow">
        <div className="setup__steps">
          <StepProgress steps={SETUP_STEPS} currentId="situation" />
        </div>

        <PageHeader
          eyebrow="Step 1 of 3"
          title="What are you trying to do?"
          intro="Pick the situation you are in. Bridge builds the pathway around it."
        />

        <div className="situations">
          {SITUATIONS.map((situation) => {
            const disabled = situation.status === 'coming-soon';

            return (
              <button
                key={situation.id}
                type="button"
                className={`situation${disabled ? ' situation--disabled' : ''}`}
                disabled={disabled}
                aria-disabled={disabled}
                onClick={() => {
                  setSituation(situation.id);
                  navigate(situation.route ?? '/profile');
                }}
              >
                <span>
                  <span className="situation__title">{situation.title}</span>
                  <span className="situation__body">{situation.description}</span>
                </span>
                <span className="situation__aside">
                  {disabled ? (
                    <Badge tone="neutral">Coming soon</Badge>
                  ) : (
                    <>
                      <Badge tone="ok" dot>
                        Available
                      </Badge>
                      <ArrowRightIcon />
                    </>
                  )}
                </span>
              </button>
            );
          })}
        </div>

        <div style={{ marginTop: 'var(--s-6)' }}>
          <TrustNote />
        </div>
      </div>
    </AppShell>
  );
}
