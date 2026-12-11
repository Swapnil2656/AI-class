import { Navigate, Outlet, useLocation } from 'react-router';
import { useAuth } from '../hooks/useAuth.js';
import { FullPageSpinner } from '../components/ui/Spinner.jsx';
import { redirectTarget } from './redirectTarget.js';

/**
 * Login and Register: a logged-in user is sent on, to the page they originally asked for
 * (kept in location.state.from by ProtectedRoute) or the dashboard.
 */
export function GuestRoute() {
  const { status } = useAuth();
  const location = useLocation();
  if (status === 'loading') return <FullPageSpinner label="Restoring your session…" />;
  if (status === 'authenticated') return <Navigate to={redirectTarget(location)} replace />;
  return <Outlet />;
}
