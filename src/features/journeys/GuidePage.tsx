import { useParams } from 'react-router-dom';
import { AppShell, Breadcrumb, PageHeader } from '../../components/AppShell';
import { Card, CardHeader } from '../../components/Card';
import { RulesChecked } from '../../components/RulesNotice';
import { SourceList } from '../../components/SourceReference';
import { TrustNote } from '../../components/TrustNote';
import { getWorkflow } from '../../workflows/registry';
import { findAuthority } from '../../workflows/types';
import { NotFoundPage } from '../not-found/NotFoundPage';
import { HoursCheck } from './HoursCheck';
import { OptDates } from './OptDates';

/** A journey with steps, a calculator and official links, but no tracking. */
export function GuidePage() {
  const { workflowId } = useParams();
  const workflow = getWorkflow(workflowId);
  if (!workflow || workflow.status !== 'guide') return <NotFoundPage />;

  return (
    <AppShell showNav={false}>
      <div className="container container--narrow">
        <PageHeader
          title={workflow.title}
          intro={workflow.description}
          breadcrumb={<Breadcrumb workflow={workflow} />}
        />

        <div className="stack-6">
          {workflow.id === 'opt' ? <OptDates /> : <HoursCheck />}

          <section aria-labelledby="steps-title">
            <h2 id="steps-title">The steps, in order</h2>
            <ol className="guide-steps">
              {workflow.stages.map((stage) => {
                const authority = findAuthority(workflow, stage.authorityId);
                return (
                  <li key={stage.id}>
                    <h3>{stage.title}</h3>
                    <p>{stage.summary}</p>
                    {stage.requiresAuthorityDecision && authority ? (
                      <p className="small muted">{authority.shortLabel} decides this one.</p>
                    ) : null}
                  </li>
                );
              })}
            </ol>
            <p className="small muted">{workflow.guideNote}</p>
          </section>

          {workflow.understand ? (
            <section aria-labelledby="know-title">
              <h2 id="know-title">{workflow.understand.title}</h2>
              <div className="know-list">
                {workflow.understand.points.map((point) => (
                  <div key={point.title}>
                    <h3>{point.title}</h3>
                    <p>{point.body}</p>
                  </div>
                ))}
              </div>
            </section>
          ) : null}

          <Card>
            <CardHeader title="Who decides what" />
            <dl className="who-list">
              {workflow.authorities.map((authority) => (
                <div key={authority.id}>
                  <dt>{authority.label}</dt>
                  <dd>{authority.decides}</dd>
                </div>
              ))}
            </dl>
          </Card>

          <Card>
            <SourceList sources={workflow.sources} title="Official pages" />
            <div className="card__note">
              <RulesChecked />
            </div>
          </Card>

          <TrustNote />
        </div>
      </div>
    </AppShell>
  );
}
