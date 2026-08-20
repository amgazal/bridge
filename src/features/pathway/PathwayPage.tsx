import { useEffect, useMemo, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { AppShell, PageHeader } from '../../components/AppShell';
import { Badge } from '../../components/Badge';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { CheckIcon } from '../../components/Icon';
import { TrustNote } from '../../components/TrustNote';
import { CPT_REQUIREMENT_POINTS } from '../../data/pathwayStages';
import { useBridge } from '../../hooks/useBridge';
import { getNextAction } from '../../utils/nextAction';
import { buildPathway } from '../../utils/pathway';
import { NextActionCard } from './NextActionCard';
import { StageItem } from './StageItem';
import './pathway.css';

const LEGEND = [
  { className: 'legend-swatch--complete', label: 'Completed' },
  { className: 'legend-swatch--current', label: 'Current' },
  { className: 'legend-swatch--attention', label: 'Needs attention' },
  { className: '', label: 'Upcoming' },
  { className: 'legend-swatch--approval', label: 'Requires human approval' },
];

export function PathwayPage() {
  const { state, setReviewedRequirements } = useBridge();
  const location = useLocation();
  const requirementsRef = useRef<HTMLDivElement>(null);

  const stages = useMemo(() => buildPathway(state), [state]);
  const nextAction = useMemo(() => getNextAction(state), [state]);

  // Support deep links from the pathway stage and the next-action card.
  useEffect(() => {
    if (location.hash === '#requirements') {
      requirementsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [location.hash]);

  const completed = stages.filter((stage) => stage.status === 'complete').length;

  return (
    <AppShell>
      <div className="container">
        <PageHeader
          eyebrow="Your pathway"
          title="Curricular Practical Training"
          intro={
            <>
              Eight stages from offer to first day. Bridge helps with the first four. The rest belong
              to Cornell — you will see exactly where the handoff happens.
            </>
          }
          aside={
            <Badge tone="neutral">
              {completed} of {stages.length} stages complete
            </Badge>
          }
        />

        <div className="stack-6">
          <NextActionCard action={nextAction} />

          <div className="journey">
            <div className="journey__legend">
              {LEGEND.map((item) => (
                <span className="journey__legend-item" key={item.label}>
                  <span className={`legend-swatch ${item.className}`} />
                  {item.label}
                </span>
              ))}
            </div>

            <ol>
              {stages.map((stage, index) => (
                <StageItem key={stage.id} stage={stage} index={index} />
              ))}
            </ol>
          </div>

          <div ref={requirementsRef} id="requirements">
            <Card>
              <div className="section-heading" style={{ marginBottom: 0 }}>
                <div className="section-heading__text">
                  <p className="eyebrow">Understand</p>
                  <h2>What CPT actually requires</h2>
                  <p className="muted small measure">
                    Six things students most often learn too late. Read these before you request
                    anything.
                  </p>
                </div>
                {state.reviewedRequirements ? (
                  <Badge tone="ok" dot>
                    Reviewed
                  </Badge>
                ) : null}
              </div>

              <div className="requirements">
                {CPT_REQUIREMENT_POINTS.map((point, index) => (
                  <article className="requirement" key={point.title}>
                    <h3 className="requirement__title">
                      <span className="requirement__number">{String(index + 1).padStart(2, '0')}</span>
                      {point.title}
                    </h3>
                    <p className="requirement__body">{point.body}</p>
                  </article>
                ))}
              </div>

              <div className="requirements__footer">
                <TrustNote variant="plain" />
                {state.reviewedRequirements ? (
                  <Button variant="ghost" size="sm" onClick={() => setReviewedRequirements(false)}>
                    Mark as not reviewed
                  </Button>
                ) : (
                  <Button variant="secondary" onClick={() => setReviewedRequirements(true)}>
                    <CheckIcon size={14} />
                    I have read this
                  </Button>
                )}
              </div>
            </Card>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
