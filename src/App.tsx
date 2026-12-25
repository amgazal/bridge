import { useEffect, useRef } from 'react';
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
import { GuidePage } from './features/journeys/GuidePage';
import { NotFoundPage } from './features/not-found/NotFoundPage';
import { PrivacyPage } from './features/privacy/PrivacyPage';
import { SummaryPage } from './features/summary/SummaryPage';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LandingPage } from './features/landing/LandingPage';
import { OfferCheckerPage } from './features/offer-checker/OfferCheckerPage';
import { ProfilePage } from './features/onboarding/ProfilePage';
import { PathwayPage } from './features/pathway/PathwayPage';
import { profileProgress } from './workflows/cpt/progress';

/** Sends the student back to onboarding if they deep-link past it. */
function RequireProfile({ children }: { children: RouteProps['element'] }) {
  const { state } = useBridge();
  if (!profileProgress(state).isComplete) {
    return <Navigate to="/profile" replace />;
  }
  return children;
}

/**
 * A page change in a single-page app is silent to a screen reader, so move
 * focus to the new page. A link to part of a page goes to that part.
 */
function PageChange() {
  const { pathname, hash, key } = useLocation();
  const isFirst = useRef(true);
  useEffect(() => {
    if (hash) {
      const target = document.getElementById(hash.slice(1));
      if (target) {
        target.tabIndex = -1;
        target.focus({ preventScroll: true });
        target.scrollIntoView();
      }
      return;
    }
    if (isFirst.current) {
      isFirst.current = false;
      return;
    }
    window.scrollTo(0, 0);
    document.getElementById('main')?.focus({ preventScroll: true });
  }, [pathname, hash, key]);
  return null;
}

export default function App() {
  return (
    <BridgeProvider>
      <Router>
        <PageChange />
        <ErrorBoundary>
        <Routes>
          <Route path="/" element={<LandingPage />} />

          {/* Journey catalog and preview journeys */}
          <Route path="/journeys" element={<JourneysPage />} />
          <Route path="/journeys/:workflowId" element={<GuidePage />} />
          <Route path="/start" element={<Navigate to="/journeys" replace />} />

          {/* CPT journey — setup */}
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="/internship" element={<InternshipPage />} />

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
            path="/summary"
            element={
              <RequireProfile>
                <SummaryPage />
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

          <Route path="/privacy" element={<PrivacyPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
        </ErrorBoundary>
      </Router>
    </BridgeProvider>
  );
}
