import type { ReactNode } from 'react';
import { NavLink } from 'react-router-dom';
import { useBridge } from '../hooks/useBridge';
import { getNextAction } from '../utils/nextAction';
import { BrandLink } from './BrandMark';
import { Button } from './Button';
import { TRUST_STATEMENT } from './TrustNote';

const NAV_ITEMS = [
  { to: '/pathway', label: 'Pathway' },
  { to: '/offer-letter', label: 'Offer letter' },
  { to: '/cpt-prep', label: 'CPT prep' },
  { to: '/dashboard', label: 'Dashboard' },
];

export function Masthead({ showNav = true }: { showNav?: boolean }) {
  const { state } = useBridge();
  const nextAction = getNextAction(state);

  return (
    <header className="masthead">
      <div className="container masthead__inner">
        <BrandLink to={state.profile.major ? '/dashboard' : '/'} />

        {showNav ? (
          <nav className="nav" aria-label="Main">
            {NAV_ITEMS.map((item) => (
              <NavLink key={item.to} to={item.to} className="nav__link">
                {item.label}
              </NavLink>
            ))}
          </nav>
        ) : null}

        <div className="masthead__actions">
          {showNav ? (
            <span className="masthead__status">Next: {nextAction.title}</span>
          ) : (
            <span className="masthead__status">CPT · Cornell University</span>
          )}
        </div>
      </div>
    </header>
  );
}

export function Footer() {
  const { resetAll } = useBridge();

  return (
    <footer className="footer">
      <div className="container footer__inner">
        <p className="footer__disclaimer">
          <strong style={{ color: 'var(--c-ink-soft)' }}>{TRUST_STATEMENT}</strong>
          <br />
          Bridge does not grant CPT, determine legal eligibility, authorize employment, or submit
          anything to Cornell.
        </p>
        <div className="footer__meta">
          <p>Bridge — Phase 1 prototype</p>
          <p>Your answers are stored only in this browser.</p>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              if (window.confirm('Clear all information you have entered into Bridge?')) resetAll();
            }}
          >
            Clear my data
          </Button>
        </div>
      </div>
    </footer>
  );
}

interface AppShellProps {
  children: ReactNode;
  showNav?: boolean;
}

export function AppShell({ children, showNav = true }: AppShellProps) {
  return (
    <>
      <Masthead showNav={showNav} />
      <main className="page">{children}</main>
      <Footer />
    </>
  );
}

interface PageHeaderProps {
  eyebrow: string;
  title: string;
  intro?: ReactNode;
  aside?: ReactNode;
}

export function PageHeader({ eyebrow, title, intro, aside }: PageHeaderProps) {
  return (
    <div className="page-header">
      <div className="page-header__top">
        <div>
          <p className="eyebrow">{eyebrow}</p>
          <h1>{title}</h1>
        </div>
        {aside}
      </div>
      {intro ? <div className="page-header__intro lede">{intro}</div> : null}
    </div>
  );
}
