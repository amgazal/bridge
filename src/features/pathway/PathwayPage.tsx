import { useEffect, useMemo, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { AppShell, PageHeader, WorkflowBreadcrumb } from '../../components/AppShell';
import { Badge } from '../../components/Badge';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { CheckIcon } from '../../components/Icon';
import { NextActionCard } from '../../components/NextAction';
import { Pathway } from '../../components/Pathway';
import { SourceList } from '../../components/SourceReference';
import { TrustNote } from '../../components/TrustNote';
import { useActiveWorkflow } from '../../hooks/useActiveWorkflow';
import { useBridge } from '../../hooks/useBridge';
import { resolveNextAction, resolveStages } from '../../workflows/types';
import '../journeys/journeys.css';
import './pathway.css';

export function PathwayPage() {
  const { state, setReviewedRequirements } = useBridge();
  const { workflow } = useActiveWorkflow();
  const location = useLocation();
  const understandRef = useRef<HTMLDivElement>(null);

  const stages = useMemo(() => resolveStages(workflow, state), [workflow, state]);
  const nextAction = useMemo(() => resolveNextAction(workflow, state), [workflow, state]);

  // Deep link from the pathway stage and the next-action card.
  useEffect(() => {
    if (location.hash === '#understand') {
      understandRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, [location.hash]);

  const completed = stages.filter((stage) => stage.status === 'complete').length;
  const youControl = stages.filter((stage) => !stage.requiresAuthorityDecision).length;

  return (
    <AppShell>
      <div className="container">
        <PageHeader
          breadcrumb={<WorkflowBreadcrumb />}
          eyebrow={workflow.tagline ?? 'Your pathway'}
          title={workflow.title}
          intro={
            <>
              {stages.length} stages from start to finish. Bridge helps with the {youControl} you
              control — the rest belong to an authority, and you will see exactly where the handoff
              happens.
            </>
          }
          aside={
            <Badge tone="neutral">
              {completed} of {stages.length} stages complete
            </Badge>
          }
        />

        <div className="stack-6">
          {nextAction ? <NextActionCard action={nextAction} workflow={workflow} /> : null}

          <Pathway stages={stages} workflow={workflow} />

          {workflow.understand ? (
            <div ref={understandRef} id="understand">
              <Card>
                <div className="section-heading" style={{ marginBottom: 0 }}>
                  <div className="section-heading__text">
                    <p className="eyebrow">Understand</p>
                    <h2>{workflow.understand.title}</h2>
                    <p className="muted small measure">{workflow.understand.description}</p>
                  </div>
                  {state.cpt.reviewedRequirements ? (
                    <Badge tone="ok" dot>
                      Reviewed
                    </Badge>
                  ) : null}
                </div>

                <ol className="understand-list" style={{ marginTop: 'var(--s-5)' }}>
                  {workflow.understand.points.map((point, index) => (
                    <li key={point.title}>
                      <p className="understand-list__title">
                        <span className="understand-list__number">
                          {String(index + 1).padStart(2, '0')}
                        </span>
                        {point.title}
                      </p>
                      <p className="understand-list__body">{point.body}</p>
                    </li>
                  ))}
                </ol>

                <div className="requirements__footer">
                  <TrustNote variant="plain" />
                  {state.cpt.reviewedRequirements ? (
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
          ) : null}

          {workflow.sources.length > 0 ? (
            <Card variant="sunken">
              <SourceList sources={workflow.sources} title="Where the official rules live" />
              <p className="micro muted" style={{ marginTop: 'var(--s-4)' }}>
                Bridge summarizes these processes in plain language. Where Bridge and an official
                source disagree, the official source is correct.
              </p>
            </Card>
          ) : null}
        </div>
      </div>
    </AppShell>
  );
}
