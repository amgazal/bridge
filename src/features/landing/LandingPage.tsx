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

/** Deliberately spans work, money, travel and campus life — not just paperwork. */
const EXAMPLES = [
  'Starting an on-campus job',
  'Accepting an internship',
  'Preparing for OPT',
  'Traveling internationally',
  'Filing U.S. taxes for the first time',
  'Navigating an unfamiliar university process',
];

export function LandingPage() {
  const { startDemo } = useBridge();
  const navigate = useNavigate();

  return (
    <>
      <Masthead showNav={false} />

      <main className="page" style={{ paddingTop: 0, paddingBottom: 0 }}>
        <section className="hero">
          <div className="container">
            <p className="hero__eyebrow">
              <LockIcon size={12} />
              An action navigator for international students
            </p>

            <h1 className="hero__title">
              From “What am I supposed to do?” to <em>“Done.”</em>
            </h1>

            <p className="hero__body">
              International students are handed processes nobody explains — spread across offices,
              websites, and PDFs written for someone else. Bridge turns them into clear personalized
              journeys: understand what the process is, prepare what you need, complete the steps you
              control, and always know what comes next.
            </p>

            <div className="hero__actions">
              <LinkButton to="/journeys" size="lg" withArrow>
                Get started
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

            <ul className="hero__examples" aria-label="Examples of what Bridge covers">
              {EXAMPLES.map((example) => (
                <li key={example}>{example}</li>
              ))}
            </ul>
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
                  Bridge is designed for international students across universities. The first
                  journey built end to end is piloted with F-1 students at Cornell: understand
                  Curricular Practical Training, check your offer letter, and prepare every answer
                  before you open the official request. More journeys and schools are on the way.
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
