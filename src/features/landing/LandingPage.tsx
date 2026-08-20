import { Footer, Masthead } from '../../components/AppShell';
import { LinkButton } from '../../components/Button';
import { CalendarIcon, DocumentIcon, LockIcon, PersonIcon } from '../../components/Icon';
import { TrustNote } from '../../components/TrustNote';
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
    body: 'Bridge asks for what the process needs in plain language, and explains every unfamiliar term as you go.',
  },
  {
    index: 'Complete',
    title: 'Know your exact next action',
    body: 'Always one next step, never a list of twelve. When it is Cornell’s turn to act, Bridge says so.',
  },
];

const VALUE = [
  {
    icon: <DocumentIcon size={20} />,
    title: 'Check your offer letter',
    body: 'Paste your letter and see whether it contains the six details a CPT request is built from — before your adviser tells you it does not.',
  },
  {
    icon: <PersonIcon size={20} />,
    title: 'Know what only Cornell can answer',
    body: 'Bridge separates what you can prepare yourself from what requires a person at your university, so you never wait on the wrong thing.',
  },
  {
    icon: <CalendarIcon size={20} />,
    title: 'Keep your dates straight',
    body: 'Your start date, end date, and graduation date in one place, checked against what your offer letter actually says.',
  },
];

export function LandingPage() {
  return (
    <>
      <Masthead showNav={false} />

      <main className="page" style={{ paddingTop: 0, paddingBottom: 0 }}>
        <section className="hero">
          <div className="container">
            <p className="hero__eyebrow">
              <LockIcon size={12} />
              Built for international students · Cornell CPT
            </p>

            <h1 className="hero__title">
              From “What am I supposed to do?” to <em>“Done.”</em>
            </h1>

            <p className="hero__body">
              Bridge is an action navigator for international college students. It helps you
              understand unfamiliar university processes, prepare the information you will be asked
              for, and know exactly what to do next — one step at a time.
            </p>

            <div className="hero__actions">
              <LinkButton to="/start" size="lg" withArrow>
                Get started
              </LinkButton>
              <span className="hero__note">Takes about five minutes. Nothing leaves your browser.</span>
            </div>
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

        <section className="value">
          <div className="container">
            <p className="eyebrow">First journey</p>
            <h2 style={{ maxWidth: '22ch' }}>
              You just received your first U.S. internship offer. Now what?
            </h2>
            <p className="lede measure" style={{ marginTop: 'var(--s-3)' }}>
              For an F-1 student at Cornell, the answer is Curricular Practical Training — a process
              most people meet for the first time under a deadline. Bridge walks you through it.
            </p>

            <div className="value__grid">
              {VALUE.map((item) => (
                <article className="value__item" key={item.title}>
                  <div className="value__icon">{item.icon}</div>
                  <h3>{item.title}</h3>
                  <p>{item.body}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="closing">
          <div className="container">
            <div className="closing__card">
              <div>
                <h2>Start with where you are.</h2>
                <p className="muted small measure">
                  Tell Bridge what you are trying to do and it builds the pathway around your
                  situation.
                </p>
              </div>
              <LinkButton to="/start" size="lg" withArrow>
                Get started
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
