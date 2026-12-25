import { useMemo } from 'react';
import { AppShell, PageHeader, WorkflowBreadcrumb } from '../../components/AppShell';
import { Badge } from '../../components/Badge';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { CheckIcon } from '../../components/Icon';
import { NextActionCard } from '../../components/NextAction';
import { Pathway } from '../../components/Pathway';
import { RulesChecked, RulesNotice } from '../../components/RulesNotice';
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

  const stages = useMemo(() => resolveStages(workflow, state), [workflow, state]);
  const nextAction = useMemo(() => resolveNextAction(workflow, state), [workflow, state]);

  const completed = stages.filter((stage) => stage.status === 'complete').length;
  const youControl = stages.filter((stage) => !stage.requiresAuthorityDecision).length;

  return (
    <AppShell>
      <div className="container">
        <PageHeader
          breadcrumb={<WorkflowBreadcrumb />}
          title={workflow.title}
          intro={`${stages.length} steps from start to finish. You control ${youControl} of them. For the rest, you’ll see who decides.`}
          aside={
            <Badge tone="neutral">
              {completed} of {stages.length} steps done
            </Badge>
          }
        />

        <div className="stack-6">
          {nextAction ? <NextActionCard action={nextAction} workflow={workflow} /> : null}

          <RulesNotice />

          <Pathway stages={stages} workflow={workflow} />

          {workflow.understand ? (
            <div id="understand">
              <Card>
                <div className="section-heading" style={{ marginBottom: 0 }}>
                  <div className="section-heading__text">
                    <h2>{workflow.understand.title}</h2>
                    <p className="muted small measure">{workflow.understand.description}</p>
                  </div>
                  {state.cpt.reviewedRequirements ? (
                    <Badge tone="ok" dot>
                      Reviewed
                    </Badge>
                  ) : null}
                </div>

                <ul className="understand-list">
                  {workflow.understand.points.map((point) => (
                    <li key={point.title}>
                      <p className="understand-list__title">
                        {point.title}
                      </p>
                      <p className="understand-list__body">{point.body}</p>
                    </li>
                  ))}
                </ul>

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
              <SourceList sources={workflow.sources} title="Official pages" />
              <div className="card__note">
                <RulesChecked />
              </div>
            </Card>
          ) : null}
        </div>
      </div>
    </AppShell>
  );
}
