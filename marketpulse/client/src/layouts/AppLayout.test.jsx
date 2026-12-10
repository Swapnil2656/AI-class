import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ROLES } from '../constants/roles.js';
import * as notificationsApi from '../features/notifications/notifications.api.js';
import { makeUser, renderWithAuth } from '../test/renderWithAuth.jsx';
import { AppLayout } from './AppLayout.jsx';

vi.mock('../features/notifications/notifications.api.js');

beforeEach(() => {
  notificationsApi.listNotifications.mockResolvedValue({ items: [], meta: { unreadCount: 0 } });
});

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

describe('AppLayout notification bell', () => {
  it('shows the unread count and the latest notifications', async () => {
    notificationsApi.listNotifications.mockResolvedValue({
      items: [
        {
          _id: 'n1',
          title: 'High-intent company',
          message: 'Mine Co reached an intent score of 80.',
          entityType: 'company',
          entityId: 'c1',
          read: false,
          createdAt: '2026-12-10T09:00:00.000Z',
        },
      ],
      meta: { unreadCount: 3 },
    });
    renderLayout(ROLES.SALES_REP);
    const bell = await screen.findByRole('button', { name: 'Notifications, 3 unread' });
    expect(notificationsApi.listNotifications).toHaveBeenCalledWith({ limit: 5 });

    await userEvent.click(bell);
    expect(screen.getByText('Mine Co reached an intent score of 80.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'View all' })).toHaveAttribute(
      'href',
      '/notifications',
    );
  });

  // A 4xx is not retried, so the error shows straight away.
  const failure = (message) => Object.assign(new Error(message), { status: 403 });

  it('says so when notifications cannot be loaded', async () => {
    notificationsApi.listNotifications.mockRejectedValue(failure('Access denied'));
    renderLayout(ROLES.SALES_REP);
    await userEvent.click(screen.getByRole('button', { name: 'Notifications' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Notifications could not be loaded. Access denied',
    );
    expect(screen.queryByText('No notifications yet')).not.toBeInTheDocument();
  });

  it('shows an error toast when "Mark all read" fails', async () => {
    notificationsApi.listNotifications.mockResolvedValue({
      items: [
        {
          _id: 'n1',
          title: 'Lead assigned to you',
          entityType: 'lead',
          entityId: 'l1',
          read: false,
          createdAt: '2026-12-10T09:00:00.000Z',
        },
      ],
      meta: { unreadCount: 1 },
    });
    notificationsApi.markAllRead.mockRejectedValue(failure('Session expired'));
    renderLayout(ROLES.SALES_REP);
    await userEvent.click(await screen.findByRole('button', { name: 'Notifications, 1 unread' }));
    await userEvent.click(screen.getByRole('button', { name: 'Mark all read' }));
    expect(await screen.findByText('Session expired')).toBeInTheDocument();
  });
});
