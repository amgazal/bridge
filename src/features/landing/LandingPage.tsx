import { useNavigate } from 'react-router-dom';
import { Footer, Masthead } from '../../components/AppShell';
import { Button, LinkButton } from '../../components/Button';
import { LockIcon } from '../../components/Icon';
import { TrustNote } from '../../components/TrustNote';
import { useBridge } from '../../hooks/useBridge';
import './landing.css';

const PHASES = [
  {
    index: 'Understand',
    title: 'See the whole process first',
    body: 'One clear map of what happens, who decides what, and where you are in it — before you fill in anything.',
  },
  {
    index: 'Prepare',
    title: 'Get your information ready',
    body: 'Bridge asks for what the process needs in plain language, explains every unfamiliar term, and checks your documents.',
  },
  {
    index: 'Complete',
    title: 'Know your exact next action',
    body: 'Always one next step, never a list of twelve. When the decision belongs to someone else, Bridge says so.',
  },
];

export function LandingPage() {
  const { state, startDemo } = useBridge();
  const navigate = useNavigate();

  return (
    <>
      <Masthead showNav={false} />

      <main id="main" tabIndex={-1} className="page" style={{ paddingTop: 0, paddingBottom: 0 }}>
        <section className="hero">
          <div className="container hero__layout">
            <div>
              <p className="hero__eyebrow">
                <LockIcon size={12} />
                For international students
              </p>

              <h1 className="hero__title">
                From “What am I supposed to do?” to <em>“Done.”</em>
              </h1>

              <p className="hero__body">
                Prepare for your internship at Cornell. Check your offer letter, organize your
                answers and see what to confirm with your adviser.
              </p>

              <div className="hero__actions">
                <LinkButton
                  to={state.activeWorkflow ? '/dashboard' : '/journeys'}
                  size="lg"
                  withArrow
                >
                  {state.activeWorkflow ? 'Resume journey' : 'Get started'}
                </LinkButton>
                <Button
                  variant="secondary"
                  size="lg"
                  onClick={() => {
                    startDemo();
                    navigate('/journeys');
                  }}
                >
                  Try the demo
                </Button>
              </div>

              <p className="hero__note">The demo uses fictional data. No account needed.</p>
            </div>
            <aside className="pilot" aria-label="Pilot journey">
              <p className="eyebrow">Cornell · F-1 pilot</p>
              <h2>Internship offer to CPT</h2>
              <ol>
                {[
                  'Add your internship details',
                  'Check the offer letter',
                  'Prepare your worksheet',
                  'Review questions with your adviser',
                ].map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ol>
              <p className="small muted">
                Bridge helps you prepare. Cornell makes the official decision.
              </p>
            </aside>
          </div>
        </section>

        <section className="phases" aria-label="How Bridge works">
          <div className="container phases__inner">
            {PHASES.map((phase, index) => (
              <article className="phase" key={phase.index}>
                <p className="phase__index">
                  {String(index + 1).padStart(2, '0')} · {phase.index}
                </p>
                <h2 className="phase__title">{phase.title}</h2>
                <p className="phase__body">{phase.body}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="closing">
          <div className="container">
            <div className="closing__card">
              <div>
                <p className="eyebrow">Pilot journey · available now</p>
                <h2>Internship offer → CPT</h2>
                <p className="muted small measure" style={{ marginTop: 'var(--s-2)' }}>
                  Explore the Cornell F-1 internship journey or preview other situations. Previews
                  leave your saved work unchanged.
                </p>
              </div>
              <LinkButton to="/journeys" size="lg" withArrow>
                Choose your journey
              </LinkButton>
            </div>
            <div style={{ marginTop: 'var(--s-5)' }}>
              <TrustNote />
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </>
  );
}
