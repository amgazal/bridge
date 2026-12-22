import { LinkButton } from '../../components/Button';
import { AppShell, PageHeader } from '../../components/AppShell';
import { Badge } from '../../components/Badge';
import { TrustNote } from '../../components/TrustNote';
import { WorkflowCard } from '../../components/WorkflowCard';
import { useBridge } from '../../hooks/useBridge';
import { WORKFLOWS, WORKFLOW_CATEGORIES, workflowsInCategory } from '../../workflows/registry';

export function JourneysPage() {
  const { state, setActiveWorkflow } = useBridge();

  const built = WORKFLOWS.filter((w) => w.status === 'available').length;
  const previews = WORKFLOWS.filter((w) => w.status === 'preview').length;

  return (
    <AppShell showNav={false}>
      <div className="container container--narrow">
        <PageHeader
          eyebrow="Choose your journey"
          title="What are you trying to do?"
          intro="Choose the Cornell F-1 pilot to begin. Previews let you explore without changing your progress."
          aside={
            <Badge tone="neutral">
              {built} available · {previews} previews
            </Badge>
          }
        />

        {state.demoMode ? (
          <div className="preview-note" style={{ marginBottom: 'var(--s-6)' }}>
            <div>
              <p className="preview-note__title">Demo loaded</p>
              <p className="preview-note__body">
                Choose the internship offer to walk through setup with fictional details, or jump
                straight to the dashboard.
              </p>
            </div>
          </div>
        ) : null}

        {state.activeWorkflow && (
          <div style={{ marginBottom: 'var(--s-5)' }}>
            <LinkButton to="/dashboard" withArrow>
              {state.demoMode ? 'View demo dashboard' : 'Resume journey'}
            </LinkButton>
          </div>
        )}
        {WORKFLOW_CATEGORIES.map((category) => (
          <section className="category" key={category.id}>
            <header className="category__head">
              <h2 className="category__title">{category.title}</h2>
              <p className="category__description">{category.description}</p>
            </header>

            <div className="workflow-grid">
              {workflowsInCategory(category.id).map((workflow) => (
                <WorkflowCard
                  key={workflow.id}
                  workflow={workflow}
                  onOpen={
                    workflow.status === 'available'
                      ? () => setActiveWorkflow(workflow.id)
                      : undefined
                  }
                />
              ))}
            </div>
          </section>
        ))}

        <div style={{ marginTop: 'var(--s-7)' }}>
          <TrustNote />
        </div>
      </div>
    </AppShell>
  );
}
