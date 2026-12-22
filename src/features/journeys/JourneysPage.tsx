import { AppShell, PageHeader } from '../../components/AppShell';
import { Badge } from '../../components/Badge';
import { TrustNote } from '../../components/TrustNote';
import { WorkflowCard } from '../../components/WorkflowCard';
import { useBridge } from '../../hooks/useBridge';
import { WORKFLOWS, WORKFLOW_CATEGORIES, workflowsInCategory } from '../../workflows/registry';

export function JourneysPage() {
  const { state, setActiveWorkflow } = useBridge();

  const built = WORKFLOWS.filter((workflow) => workflow.status !== 'coming-soon').length;

  return (
    <AppShell showNav={false}>
      <div className="container container--narrow">
        <PageHeader
          eyebrow="Choose your journey"
          title="What are you trying to do?"
          intro="Pick the situation you are in. Bridge builds the pathway around it, explains the unfamiliar parts, and tells you who decides what."
          aside={
            <Badge tone="neutral">
              {built} open now · {WORKFLOWS.length - built} more coming
            </Badge>
          }
        />

        {state.demoMode ? (
          <div className="preview-note" style={{ marginBottom: 'var(--s-6)' }}>
            <div>
              <p className="preview-note__title">Demo loaded</p>
              <p className="preview-note__body">
                Bridge covers work, travel, money, and campus life. Open{' '}
                <strong>“I received an internship offer”</strong> to see the journey that is built
                end to end — the demo student and employer are already filled in.
              </p>
            </div>
          </div>
        ) : null}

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
                  onOpen={workflow.status === 'available' ? () => setActiveWorkflow(workflow.id) : undefined}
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
