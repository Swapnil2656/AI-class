import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router';
import { describe, expect, it } from 'vitest';
import { ROLES } from '../constants/roles.js';
import { makeUser, renderWithAuth } from '../test/renderWithAuth.jsx';
import { AppLayout } from './AppLayout.jsx';

const renderLayout = (role) =>
  renderWithAuth(
    <Routes>
      <Route element={<AppLayout />}>
        <Route path="/dashboard" element={<p>content</p>} />
      </Route>
    </Routes>,
    { route: '/dashboard', auth: { user: makeUser(role) } },
  );

const menuItems = () =>
  within(screen.getByRole('navigation', { name: 'Main' }))
    .getAllByRole('link')
    .map((link) => link.textContent);

describe('AppLayout sidebar', () => {
  it.each([
    [ROLES.ADMIN, ['Dashboard', 'Companies', 'Contacts', 'Leads', 'Campaigns', 'Tasks', 'Users']],
    [ROLES.SALES_MANAGER, ['Dashboard', 'Companies', 'Contacts', 'Leads', 'Campaigns', 'Tasks']],
    [ROLES.SALES_REP, ['Dashboard', 'Companies', 'Contacts', 'Leads', 'Tasks']],
    [ROLES.MARKETING_MANAGER, ['Dashboard', 'Companies', 'Contacts', 'Campaigns', 'Tasks']],
  ])('shows %s only their menu items', (role, expected) => {
    renderLayout(role);
    expect(menuItems()).toEqual(expected);
  });

  it('logs out from the user menu', async () => {
    const { auth } = renderLayout(ROLES.SALES_REP);
    await userEvent.click(screen.getByRole('button', { name: /test sales_rep/i }));
    await userEvent.click(screen.getByRole('menuitem', { name: 'Log out' }));
    expect(auth.logout).toHaveBeenCalledOnce();
  });
});
