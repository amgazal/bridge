import { report } from './operations';
import { lazy, Suspense, useLayoutEffect, useRef } from 'react';
import {
  Navigate,
  Route,
  BrowserRouter as Router,
  Routes,
  useLocation,
  type RouteProps,
} from 'react-router-dom';
import { AppShell } from './components/AppShell';
import { useBridge } from './hooks/useBridge';
import { BridgeProvider } from './state/BridgeProvider';

import { InternshipPage } from './features/internship/InternshipPage';
import { JourneysPage } from './features/journeys/JourneysPage';
import { WorkflowPreviewPage } from './features/journeys/WorkflowPreviewPage';
import { LandingPage } from './features/landing/LandingPage';

import { ProfilePage } from './features/onboarding/ProfilePage';
import { PathwayPage } from './features/pathway/PathwayPage';
import { profileProgress, supportsPilot } from './workflows/cpt/progress';

/** Sends the student back to onboarding if they deep-link past it. */
function RequireProfile({ children }: { children: RouteProps['element'] }) {
  const { state } = useBridge();
  if (!profileProgress(state).isComplete || !supportsPilot(state.profile)) {
    return <Navigate to="/profile" replace />;
  }
  return children;
}

function ScrollToTop() {
  const { pathname, hash } = useLocation();
  const previous = useRef(pathname);
  useLayoutEffect(() => {
    const heading =
      pathname === '/dashboard' ? 'Dashboard' : document.querySelector('main h1')?.textContent;
    document.title =
      pathname === '/'
        ? 'Bridge · International student journeys'
        : (heading || 'Student journeys') + ' · Bridge';
    if (!hash) {
      window.scrollTo(0, 0);
      if (previous.current !== pathname)
        document.querySelector<HTMLElement>('main')?.focus({ preventScroll: true });
    }
    previous.current = pathname;
  }, [pathname, hash]);
  return null;
}

// Preserve in-memory progress and sync controls if a route chunk cannot be fetched.
function unavailableRoute() {
  report('route', 'temporary');
  return {
    default: () => (
      <AppShell>
        <div className="container">
          <h1>Page unavailable</h1>
          <p role="alert">
            Reconnect to load this page. Check that edits are saved before refreshing.
          </p>
        </div>
      </AppShell>
    ),
  };
}

const CptPrepPage = lazy(() =>
  import('./features/cpt-prep/CptPrepPage')
    .then((m) => ({ default: m.CptPrepPage }))
    .catch(unavailableRoute),
);
const DashboardPage = lazy(() =>
  import('./features/dashboard/DashboardPage')
    .then((m) => ({ default: m.DashboardPage }))
    .catch(unavailableRoute),
);
const OfferCheckerPage = lazy(() =>
  import('./features/offer-checker/OfferCheckerPage')
    .then((m) => ({ default: m.OfferCheckerPage }))
    .catch(unavailableRoute),
);
const Provider = import.meta.env.BRIDGE_PUBLIC_KEY
  ? lazy(() => import('./auth/Accounts'))
  : BridgeProvider;
const AccountPage = lazy(() =>
  import('./auth/AccountPage').then((m) => ({ default: m.AccountPage })),
);

export default function App() {
  return (
    <Suspense
      fallback={
        <p className="container page" role="status">
          Loading Bridge…
        </p>
      }
    >
      <Provider>
        <Router>
          <ScrollToTop />
          <Routes>
            {import.meta.env.BRIDGE_PUBLIC_KEY && (
              <Route path="/account" element={<AccountPage />} />
            )}
            <Route path="/" element={<LandingPage />} />

            {/* Journey catalog and preview journeys */}
            <Route path="/journeys" element={<JourneysPage />} />
            <Route path="/journeys/:workflowId" element={<WorkflowPreviewPage />} />
            <Route path="/start" element={<Navigate to="/journeys" replace />} />

            {/* CPT journey — setup */}
            <Route path="/profile" element={<ProfilePage />} />
            <Route
              path="/internship"
              element={
                <RequireProfile>
                  <InternshipPage />
                </RequireProfile>
              }
            />

            {/* Active-journey screens */}
            <Route
              path="/pathway"
              element={
                <RequireProfile>
                  <PathwayPage />
                </RequireProfile>
              }
            />
            <Route
              path="/offer-letter"
              element={
                <RequireProfile>
                  <OfferCheckerPage />
                </RequireProfile>
              }
            />
            <Route
              path="/cpt-prep"
              element={
                <RequireProfile>
                  <CptPrepPage />
                </RequireProfile>
              }
            />
            <Route
              path="/dashboard"
              element={
                <RequireProfile>
                  <DashboardPage />
                </RequireProfile>
              }
            />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Router>
      </Provider>
    </Suspense>
  );
}
