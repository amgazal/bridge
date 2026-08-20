import { useEffect } from 'react';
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
import { LandingPage } from './features/landing/LandingPage';
import { OfferCheckerPage } from './features/offer-checker/OfferCheckerPage';
import { ProfilePage } from './features/onboarding/ProfilePage';
import { SituationPage } from './features/onboarding/SituationPage';
import { PathwayPage } from './features/pathway/PathwayPage';
import { profileProgress } from './utils/progress';

/** Sends the student back to onboarding if they deep-link past it. */
function RequireProfile({ children }: { children: RouteProps['element'] }) {
  const { state } = useBridge();
  if (!profileProgress(state).isComplete) {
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

export default function App() {
  return (
    <BridgeProvider>
      <Router>
        <ScrollToTop />
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/start" element={<SituationPage />} />
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="/internship" element={<InternshipPage />} />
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
    </BridgeProvider>
  );
}
