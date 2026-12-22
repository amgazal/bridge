import { useBridge } from '../../hooks/useBridge';
import { Link, Navigate, useParams } from 'react-router-dom';
import { AppShell, PageHeader } from '../../components/AppShell';
import { Badge } from '../../components/Badge';
import { LinkButton } from '../../components/Button';
import { Card, CardHeader } from '../../components/Card';
import { InfoIcon } from '../../components/Icon';
import { NextActionCard } from '../../components/NextAction';
import { Pathway } from '../../components/Pathway';
import { SourceList } from '../../components/SourceReference';
import { TrustBadge, TrustLegend } from '../../components/TrustBadge';
import { TrustNote } from '../../components/TrustNote';
import { getCategory, getWorkflow } from '../../workflows/registry';
import { findAuthority } from '../../workflows/types';
import '../pathway/pathway.css';

export function WorkflowPreviewPage() {
  const { state } = useBridge();
  const { workflowId } = useParams();
  const workflow = getWorkflow(workflowId);

  if (!workflow || workflow.status === 'coming-soon' || !workflow.preview) {
    return <Navigate to="/journeys" replace />;
  }

  const category = getCategory(workflow.categoryId);

  return (
    <AppShell showNav={false}>
      <div className="container">
        <PageHeader
          eyebrow={workflow.tagline ?? 'Preview journey'}
          title={workflow.title}
          intro={workflow.description}
          breadcrumb={
            <nav className="breadcrumb" aria-label="Breadcrumb">
              <Link to="/">Bridge</Link>
              <span aria-hidden="true">›</span>
              <Link to="/journeys">{category?.title}</Link>
              <span aria-hidden="true">›</span>
              <span aria-current="page">{workflow.navTitle}</span>
            </nav>
          }
          aside={
            <Badge tone="brand" dot>
              Preview
            </Badge>
          }
        />

        <div className="stack-5">
          <div className="preview-note">
            <InfoIcon size={18} className="preview-note__icon" />
            <div>
              <p className="preview-note__title">This journey is a preview</p>
              <p className="preview-note__body">
                {workflow.previewNote?.replace(/^This journey is a preview\. /, '')}
              </p>
              {state.activeWorkflow && (
                <Link className="resume-link" to="/dashboard">
                  Return to dashboard
                </Link>
              )}
            </div>
          </div>

          <NextActionCard action={workflow.preview.nextAction} workflow={workflow} illustrative />

          <div className="preview-layout">
            <div className="stack-5">
              <div>
                <p className="eyebrow" style={{ marginBottom: 'var(--s-3)' }}>
                  The pathway
                </p>
                <Pathway stages={workflow.preview.stages} workflow={workflow} />
              </div>
            </div>

            <div className="stack-4">
              {workflow.understand ? (
                <Card>
                  <CardHeader title={workflow.understand.title} />
                  <p className="small muted" style={{ marginBottom: 'var(--s-4)' }}>
                    {workflow.understand.description}
                  </p>
                  <ol className="understand-list">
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
                </Card>
              ) : null}

              <Card>
                <CardHeader title="What this journey needs" />
                <div style={{ marginBottom: 'var(--s-4)' }}>
                  <TrustLegend />
                </div>
                <div className="requirement-list">
                  {workflow.requirements.map((requirement) => {
                    const authority = findAuthority(workflow, requirement.authorityId);
                    return (
                      <div className="requirement-row" key={requirement.id}>
                        <div className="requirement-row__text">
                          <p className="requirement-row__label">{requirement.label}</p>
                          <p className="requirement-row__description">{requirement.description}</p>
                        </div>
                        <div className="requirement-row__badges">
                          {requirement.necessity === 'supporting' ? (
                            <Badge tone="neutral">Supporting</Badge>
                          ) : null}
                          <TrustBadge level={requirement.trust} authority={authority?.shortLabel} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </Card>

              <Card>
                <CardHeader title="Who decides what" />
                <div className="data-list">
                  {workflow.authorities.map((authority) => (
                    <div key={authority.id} style={{ marginBottom: 'var(--s-3)' }}>
                      <p className="requirement-row__label">{authority.label}</p>
                      <p className="requirement-row__description">{authority.decides}</p>
                    </div>
                  ))}
                </div>
                <SourceList sources={workflow.sources} />
              </Card>
            </div>
          </div>

          <div className="row row--between row--wrap" style={{ gap: 'var(--s-4)' }}>
            <TrustNote variant="plain" />
            <LinkButton to="/journeys" variant="secondary" withArrow>
              Browse other journeys
            </LinkButton>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
