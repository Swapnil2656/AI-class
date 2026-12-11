import { screen } from '@testing-library/react';
import { Route, Routes } from 'react-router';
import { describe, expect, it } from 'vitest';
import { ROLES } from '../constants/roles.js';
import { makeUser, renderWithAuth } from '../test/renderWithAuth.jsx';
import { GuestRoute } from './GuestRoute.jsx';
import { ProtectedRoute } from './ProtectedRoute.jsx';
import { RoleRoute } from './RoleRoute.jsx';

const tree = (
  <Routes>
    <Route element={<GuestRoute />}>
      <Route path="/login" element={<p>login page</p>} />
    </Route>
    <Route element={<ProtectedRoute />}>
      <Route path="/dashboard" element={<p>dashboard page</p>} />
      <Route element={<RoleRoute page="users" />}>
        <Route path="/users" element={<p>users page</p>} />
      </Route>
      <Route element={<RoleRoute page="leads" />}>
        <Route path="/leads" element={<p>leads page</p>} />
      </Route>
    </Route>
  </Routes>
);

describe('ProtectedRoute', () => {
  it('redirects a logged-out visitor to /login', () => {
    renderWithAuth(tree, { route: '/dashboard' });
    expect(screen.getByText('login page')).toBeInTheDocument();
    expect(screen.queryByText('dashboard page')).not.toBeInTheDocument();
  });

  it('shows a spinner while the session is being restored', () => {
    renderWithAuth(tree, { route: '/dashboard', auth: { status: 'loading' } });
    expect(screen.getByRole('status', { name: /restoring your session/i })).toBeInTheDocument();
    expect(screen.queryByText('dashboard page')).not.toBeInTheDocument();
  });

  it('renders the page for a logged-in user', () => {
    renderWithAuth(tree, { route: '/dashboard', auth: { user: makeUser(ROLES.SALES_REP) } });
    expect(screen.getByText('dashboard page')).toBeInTheDocument();
  });
});

describe('GuestRoute', () => {
  it('sends a logged-in user back to the page they first asked for', () => {
    renderWithAuth(tree, {
      route: { pathname: '/login', state: { from: { pathname: '/users', search: '' } } },
      auth: { user: makeUser(ROLES.ADMIN) },
    });
    expect(screen.getByText('users page')).toBeInTheDocument();
  });

  it('sends a logged-in user from /login to the dashboard', () => {
    renderWithAuth(tree, { route: '/login', auth: { user: makeUser(ROLES.ADMIN) } });
    expect(screen.getByText('dashboard page')).toBeInTheDocument();
  });
});

describe('RoleRoute', () => {
  it('lets an Admin open User Management', () => {
    renderWithAuth(tree, { route: '/users', auth: { user: makeUser(ROLES.ADMIN) } });
    expect(screen.getByText('users page')).toBeInTheDocument();
  });

  it.each([ROLES.SALES_MANAGER, ROLES.SALES_REP, ROLES.MARKETING_MANAGER])(
    'shows an access message to %s on /users',
    (role) => {
      renderWithAuth(tree, { route: '/users', auth: { user: makeUser(role) } });
      expect(screen.getByRole('alert')).toHaveTextContent(/don’t have access/i);
      expect(screen.queryByText('users page')).not.toBeInTheDocument();
    },
  );

  it('blocks Marketing Managers from Leads but not Sales Reps', () => {
    const { unmount } = renderWithAuth(tree, {
      route: '/leads',
      auth: { user: makeUser(ROLES.MARKETING_MANAGER) },
    });
    expect(screen.queryByText('leads page')).not.toBeInTheDocument();
    unmount();
    renderWithAuth(tree, { route: '/leads', auth: { user: makeUser(ROLES.SALES_REP) } });
    expect(screen.getByText('leads page')).toBeInTheDocument();
  });
});
