import { AppShell, PageHeader } from '../../components/AppShell';
import { ExternalLinkIcon } from '../../components/Icon';
import { TrustNote } from '../../components/TrustNote';
import { WorkflowCard } from '../../components/WorkflowCard';
import { useBridge } from '../../hooks/useBridge';
import { OFFICIAL_PAGES, WORKFLOWS } from '../../workflows/registry';

export function JourneysPage() {
  const { state, setActiveWorkflow } = useBridge();

  return (
    <AppShell showNav={false}>
      <div className="container container--narrow">
        <PageHeader
          title="What are you trying to do?"
          intro="Pick the one that matches. Bridge shows you the steps, explains the unfamiliar parts, and tells you who decides what."
        />

        <div className="stack-6">
          {state.demoMode ? (
            <p className="demo-hint">
              The demo student is loaded. Open <strong>I received an internship offer</strong> to
              follow it from start to finish.
            </p>
          ) : null}

          <div className="workflow-grid">
            {WORKFLOWS.map((workflow) => (
              <WorkflowCard
                key={workflow.id}
                workflow={workflow}
                // Guides keep no progress, so only a tracked journey becomes active.
                onOpen={(opened) => {
                  if (opened.engine) setActiveWorkflow(opened.id);
                }}
              />
            ))}
          </div>

          <section aria-labelledby="elsewhere-title">
            <h2 id="elsewhere-title">Looking for something else?</h2>
            <p className="muted">
              Bridge doesn’t cover these yet. Here’s the right page at Cornell for each one.
            </p>
            <ul className="official-list">
              {OFFICIAL_PAGES.map((page) => (
                <li key={page.url}>
                  <a href={page.url} target="_blank" rel="noreferrer noopener">
                    {page.title}
                    <ExternalLinkIcon size={13} />
                    <span className="visually-hidden"> (opens in a new tab)</span>
                  </a>
                  <p>{page.description}</p>
                </li>
              ))}
            </ul>
          </section>

          <TrustNote />
        </div>
      </div>
    </AppShell>
  );
}
