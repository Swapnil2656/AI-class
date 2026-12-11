import { Link, Outlet } from 'react-router';
import { useAuth } from '../hooks/useAuth.js';
import { canAccessPage } from '../constants/navigation.js';
import { ErrorState } from '../components/ui/ErrorState.jsx';

/** Blocks a page the current role cannot open (navigation only; the API enforces access). */
export function RoleRoute({ page }) {
  const { user } = useAuth();

  if (!canAccessPage(user?.role, page)) {
    return (
      <ErrorState
        title="You don’t have access to this page"
        message="Your role does not include this section. Ask an administrator if you need access."
        action={
          <Link to="/dashboard" className="text-sm font-medium text-indigo-600 hover:underline">
            Go to dashboard
          </Link>
        }
      />
    );
  }
  return <Outlet />;
}
