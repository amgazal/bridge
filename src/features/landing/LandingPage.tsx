import { useEffect, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Footer, Masthead } from '../../components/AppShell';
import { Button, LinkButton } from '../../components/Button';
import { RulesChecked } from '../../components/RulesNotice';
import { buildDemoLetter, demoDates } from '../../data/demoOfferLetter';
import { buildDemoState } from '../../data/demoScenario';
import { useBridge } from '../../hooks/useBridge';
import { formatDateLong } from '../../utils/format';
import { analyzeOfferLetter } from '../../utils/offerLetterAnalyzer';
import { WORKFLOWS } from '../../workflows/registry';
import { cptEngine } from '../../workflows/cpt/engine';
import { applyByDate } from '../../workflows/cpt/timing';
import './landing.css';

const STEPS = [
  {
    title: 'See the whole process',
    body: 'Every step in order, and who decides each one, before you fill anything in.',
  },
  {
    title: 'Get ready',
    body: 'Check your offer letter, work out your dates, and prepare your answers with plain explanations.',
  },
  {
    title: 'Know what’s next',
    body: 'One next step at a time, with the date it’s due.',
  },
];

/** The real engine, run on the demo student, so the picture is the product. */
function useExample() {
  return useMemo(() => {
    const state = buildDemoState();
    const letter = buildDemoLetter(demoDates());
    state.cpt.offerLetter = {
      ...state.cpt.offerLetter,
      analysis: analyzeOfferLetter(letter, state.cpt.internship, false),
    };
    return { action: cptEngine.getNextAction(state), applyBy: applyByDate(state) };
  }, []);
}

export function LandingPage() {
  const { startDemo } = useBridge();
  const navigate = useNavigate();
  const { action, applyBy } = useExample();

  useEffect(() => {
    document.title = 'Bridge | Internship and work steps for international students';
  }, []);

  return (
    <>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <Masthead showNav={false} />

      <main className="landing" id="main" tabIndex={-1}>
        <section className="container hero">
          <div>
            <h1 className="hero__title">From “What am I supposed to do?” to “Done.”</h1>
            <p className="hero__body">
              Bridge walks international students through the steps for working in the U.S. It shows
              you what to prepare, who decides, and what to do next. It’s written for F-1 students at
              Cornell.
            </p>
            <div className="hero__actions">
              <LinkButton to="/journeys" size="lg">
                Get started
              </LinkButton>
              <Button
                variant="secondary"
                size="lg"
                onClick={() => {
                  startDemo();
                  navigate('/dashboard');
                }}
              >
                Try the demo
              </Button>
            </div>
            <p className="small muted">
              No account. Your answers stay in your browser.{' '}
              <Link to="/privacy">How your information is handled</Link>
            </p>
          </div>

          <figure className="example">
            <figcaption className="small muted">What a student sees after checking a letter</figcaption>
            <p className="example__title">{action.title}</p>
            <p>{action.why}</p>
            {applyBy ? (
              <p className="example__date">
                <span className="muted">Send the request to Cornell by</span>
                <strong>{formatDateLong(applyBy)}</strong>
              </p>
            ) : null}
          </figure>
        </section>

        <section className="band" aria-labelledby="how-title">
          <div className="container">
            <h2 id="how-title">How it works</h2>
            <ol className="how">
              {STEPS.map((step) => (
                <li key={step.title}>
                  <h3>{step.title}</h3>
                  <p>{step.body}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="container covers" aria-labelledby="covers-title">
          <h2 id="covers-title">What it covers</h2>
          <ul>
            {WORKFLOWS.map((workflow) => (
              <li key={workflow.id}>
                <h3>
                  <Link to={workflow.status === 'guide' ? workflow.entryRoute : '/journeys'}>
                    {workflow.title}
                  </Link>
                </h3>
                <p>{workflow.description}</p>
              </li>
            ))}
          </ul>
          <RulesChecked />
        </section>
      </main>

      <Footer />
    </>
  );
}
