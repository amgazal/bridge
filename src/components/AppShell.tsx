import { useEffect, type ReactNode } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { useBridge } from '../hooks/useBridge';
import { useActiveWorkflow } from '../hooks/useActiveWorkflow';
import type { WorkflowDefinition } from '../workflows/types';
import { BrandLink } from './BrandMark';
import { TRUST_STATEMENT } from './TrustNote';

/** Journey-aware navigation: shared destinations plus the journey's own tools. */
function useNavItems() {
  const { workflow, isActive } = useActiveWorkflow();

  if (!isActive) {
    return [{ to: '/journeys', label: 'Journeys' }];
  }

  return [
    { to: '/pathway', label: 'Pathway' },
    ...workflow.tools.map((tool) => ({ to: tool.to, label: tool.navLabel })),
    { to: '/dashboard', label: 'Dashboard' },
    { to: '/summary', label: 'Summary' },
  ];
}

export function DemoBanner() {
  const { state, exitDemo } = useBridge();
  if (!state.demoMode) return null;

  return (
    <div className="demo-banner">
      <div className="container demo-banner__inner">
        <p className="demo-banner__text">
          <strong>You’re in the demo.</strong> The student and employer are made up. Your own
          answers are set aside until you leave.
        </p>
        <button type="button" className="demo-banner__exit" onClick={exitDemo}>
          Leave demo
        </button>
      </div>
    </div>
  );
}

export function Masthead({ showNav = true }: { showNav?: boolean }) {
  const { state, saveFailed } = useBridge();
  const { isActive } = useActiveWorkflow();
  const navItems = useNavItems();

  return (
    <header className="site-top">
      <DemoBanner />
      {saveFailed ? (
        <p className="save-warning" role="alert">
          Your browser isn’t letting Bridge save. Your answers will be lost when you close this tab.
        </p>
      ) : null}
      <div className="masthead">
        <div className="container masthead__inner">
          <BrandLink to={state.activeWorkflow ? '/dashboard' : '/'} />
          {showNav && isActive ? (
            <nav className="nav" aria-label="Main">
              {navItems.map((item) => (
                <NavLink key={item.to} to={item.to} className="nav__link">
                  {item.label}
                </NavLink>
              ))}
            </nav>
          ) : null}
          <Link to="/journeys" className="nav__link masthead__all">
            All journeys
          </Link>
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
          <strong>{TRUST_STATEMENT}</strong> It can’t authorize work, decide your status, give legal
          advice, or file anything for you.
        </p>
        <div className="footer__links">
          <Link to="/privacy">Your information</Link>
          <button
            type="button"
            onClick={() => {
              if (window.confirm('Delete everything you’ve entered? This can’t be undone.')) resetAll();
            }}
          >
            Clear my data
          </button>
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
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <Masthead showNav={showNav} />
      <main className="page" id="main" tabIndex={-1}>
        {children}
      </main>
      <Footer />
    </>
  );
}

interface PageHeaderProps {
  title: string;
  intro?: ReactNode;
  aside?: ReactNode;
  breadcrumb?: ReactNode;
}

export function PageHeader({ title, intro, aside, breadcrumb }: PageHeaderProps) {
  useEffect(() => {
    document.title = `${title} | Bridge`;
  }, [title]);

  return (
    <div className="page-header">
      {breadcrumb ? <div className="page-header__breadcrumb">{breadcrumb}</div> : null}
      <div className="page-header__top">
        <h1>{title}</h1>
        {aside}
      </div>
      {intro ? <div className="page-header__intro lede">{intro}</div> : null}
    </div>
  );
}

export function Breadcrumb({ workflow }: { workflow: WorkflowDefinition }) {
  return (
    <nav className="breadcrumb" aria-label="Breadcrumb">
      <Link to="/journeys">All journeys</Link>
      <span aria-hidden="true">/</span>
      <span>{workflow.navTitle}</span>
    </nav>
  );
}

export function WorkflowBreadcrumb() {
  const { workflow } = useActiveWorkflow();
  return <Breadcrumb workflow={workflow} />;
}
