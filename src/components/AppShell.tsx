import { SyncStatus } from './SyncStatus';
import { useContext } from 'react';
import { AccountContext } from '../auth/context';
import type { ReactNode } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { useBridge } from '../hooks/useBridge';
import { useActiveWorkflow } from '../hooks/useActiveWorkflow';
import { getCategory } from '../workflows/registry';
import { BrandLink } from './BrandMark';
import { Button } from './Button';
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
  ];
}

export function DemoBanner() {
  const { state, exitDemo } = useBridge();
  if (!state.demoMode) return null;

  return (
    <div className="demo-banner" role="region" aria-label="Demo session">
      <div className="container demo-banner__inner">
        <p className="demo-banner__text">
          <strong>Demo mode.</strong> Fictional data. Changes disappear on exit or reload.
        </p>
        <button type="button" className="demo-banner__exit" onClick={exitDemo}>
          Exit demo
        </button>
      </div>
    </div>
  );
}

export function Masthead({ showNav = true }: { showNav?: boolean }) {
  const account = useContext(AccountContext);
  const { state, persistenceError } = useBridge();
  const { workflow, isActive } = useActiveWorkflow();
  const navItems = useNavItems();
  const category = getCategory(workflow.categoryId);

  return (
    <>
      <a href="#main" className="skip">
        Skip to content
      </a>
      {account?.email ? (
        <SyncStatus />
      ) : (
        persistenceError && (
          <p className="container" role="alert">
            {persistenceError === 'conflict'
              ? 'Progress changed in another tab. These edits are unsaved. Review your changes before reloading.'
              : persistenceError === 'unsupported'
                ? 'This progress was saved by a newer version of Bridge. Use that version to continue.'
                : persistenceError === 'invalid'
                  ? 'Some progress could not be read or saved. Please review your answers.'
                  : account?.email
                    ? 'Account operation failed. Changes or deletion may be unsaved. Reconnect and reload before continuing.'
                    : 'Browser storage failed. Changes may be lost and older data may remain. Check site storage permissions and retry saving or clearing your data.'}
          </p>
        )
      )}
      <DemoBanner />
      <header className="masthead">
        <div className="container masthead__inner">
          <BrandLink to={state.activeWorkflow ? '/dashboard' : '/'} />

          {showNav ? (
            <nav className="nav" aria-label="Main">
              {navItems.map((item) => (
                <NavLink key={item.to} to={item.to} className="nav__link">
                  {item.label}
                </NavLink>
              ))}
            </nav>
          ) : null}

          <div className="masthead__actions">
            {account && (
              <Link className="nav__link" to="/account">
                {account.email ? 'Account' : 'Sign in'}
              </Link>
            )}
            {showNav && isActive ? (
              <Link to="/journeys" className="journey-chip">
                <span className="journey-chip__path">
                  {category?.title ?? 'Journey'}
                  <span aria-hidden="true"> › </span>
                </span>
                <span className="journey-chip__name">{workflow.navTitle}</span>
                <span className="journey-chip__change">Change</span>
              </Link>
            ) : (
              <Link to="/journeys" className="nav__link">
                Browse journeys
              </Link>
            )}
          </div>
        </div>
      </header>
    </>
  );
}

export function Footer() {
  const account = useContext(AccountContext);
  const { resetAll, state } = useBridge();

  return (
    <footer className="footer">
      <div className="container footer__inner">
        <p className="footer__disclaimer">
          <strong style={{ color: 'var(--c-ink-soft)' }}>{TRUST_STATEMENT}</strong>
          <br />
          Bridge does not authorize employment, grant CPT or OPT, determine immigration status,
          provide legal advice, prepare or submit tax returns, replace university staff, or file
          government forms.
        </p>
        <div className="footer__meta">
          <p>Bridge · Cornell F-1 pilot</p>
          <p>
            {account?.email
              ? 'Personal progress uses your account.'
              : 'Personal progress uses this browser’s storage.'}{' '}
            Bridge does not save your letter text.
          </p>
          {!state.demoMode && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                if (
                  window.confirm(
                    account?.email
                      ? 'Clear your account progress? Your account and browser guest data will remain.'
                      : 'Clear guest progress from this browser?',
                  )
                )
                  resetAll();
              }}
            >
              Clear my data
            </Button>
          )}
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
      <main id="main" tabIndex={-1} className="page">
        {children}
      </main>
      <Footer />
    </>
  );
}

interface PageHeaderProps {
  eyebrow: string;
  title: string;
  intro?: ReactNode;
  aside?: ReactNode;
  breadcrumb?: ReactNode;
}

export function PageHeader({ eyebrow, title, intro, aside, breadcrumb }: PageHeaderProps) {
  return (
    <div className="page-header">
      {breadcrumb ? <div className="page-header__breadcrumb">{breadcrumb}</div> : null}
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

/** "Bridge › Work & career › Internship / CPT" */
export function WorkflowBreadcrumb() {
  const { workflow } = useActiveWorkflow();
  const category = getCategory(workflow.categoryId);

  return (
    <nav className="breadcrumb" aria-label="Breadcrumb">
      <Link to="/">Bridge</Link>
      <span aria-hidden="true">›</span>
      <Link to="/journeys">{category?.title}</Link>
      <span aria-hidden="true">›</span>
      <span aria-current="page">{workflow.navTitle}</span>
    </nav>
  );
}
