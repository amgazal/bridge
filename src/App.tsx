import { lazy, Suspense, useEffect } from 'react';
import {
  Navigate,
  Route,
  BrowserRouter as Router,
  Routes,
  useLocation,
  type RouteProps,
} from 'react-router-dom';
import { useBridge } from './hooks/useBridge';
import { BridgeProvider } from './state/BridgeProvider';
import { CptPrepPage } from './features/cpt-prep/CptPrepPage';
import { DashboardPage } from './features/dashboard/DashboardPage';
import { InternshipPage } from './features/internship/InternshipPage';
import { JourneysPage } from './features/journeys/JourneysPage';
import { WorkflowPreviewPage } from './features/journeys/WorkflowPreviewPage';
import { LandingPage } from './features/landing/LandingPage';
import { OfferCheckerPage } from './features/offer-checker/OfferCheckerPage';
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
  useEffect(() => {
    if (!hash) window.scrollTo(0, 0);
  }, [pathname, hash]);
  return null;
}

const Provider = import.meta.env.BRIDGE_LOCAL_PUBLIC_KEY
  ? lazy(() => import('./auth/Accounts'))
  : BridgeProvider;
const AccountPage = lazy(() =>
  import('./auth/AccountPage').then((m) => ({ default: m.AccountPage })),
);

export default function App() {
  return (
    <Suspense fallback={<p role="status">Loading Bridge…</p>}>
      <Provider>
        <Router>
          <ScrollToTop />
          <Routes>
            {import.meta.env.BRIDGE_LOCAL_PUBLIC_KEY && (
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
