import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as notificationsApi from '../../features/notifications/notifications.api.js';
import { makeUser, renderWithAuth } from '../../test/renderWithAuth.jsx';
import NotificationsPage from './NotificationsPage.jsx';

vi.mock('../../features/notifications/notifications.api.js');

const assigned = {
  _id: 'n1',
  type: 'lead_assigned',
  title: 'Lead assigned to you',
  message: 'Mine ERP is now yours.',
  entityType: 'lead',
  entityId: 'l1',
  read: false,
  createdAt: '2026-12-10T09:00:00.000Z',
};
const due = {
  _id: 'n2',
  type: 'task_due_soon',
  title: 'Task due soon',
  message: '"Call Priya" is due within 24 hours.',
  entityType: 'task',
  entityId: 't1',
  read: true,
  createdAt: '2026-12-09T09:00:00.000Z',
};

const renderPage = () =>
  renderWithAuth(
    <Routes>
      <Route path="/notifications" element={<NotificationsPage />} />
      <Route path="/leads/:id" element={<p>lead page</p>} />
    </Routes>,
    { route: '/notifications', auth: { user: makeUser('sales_rep') } },
  );

beforeEach(() => {
  notificationsApi.listNotifications.mockResolvedValue({
    items: [assigned, due],
    meta: { page: 1, limit: 20, total: 2, totalPages: 1, unreadCount: 1 },
  });
  notificationsApi.markRead.mockResolvedValue({ ...assigned, read: true });
  notificationsApi.markAllRead.mockResolvedValue({ updated: 1 });
});

describe('NotificationsPage', () => {
  it('lists the history with the unread one marked', async () => {
    renderPage();
    expect(await screen.findByText('1 unread')).toBeInTheDocument();
    const unread = screen.getByRole('button', { name: /^Unread:\s*Lead assigned to you/ });
    expect(unread).toHaveTextContent('Mine ERP is now yours.');
    // The read one has no "Unread" prefix.
    expect(screen.getByRole('button', { name: /^Task due soon/ })).toBeInTheDocument();
  });

  it('opening a notification marks it read and goes to its record', async () => {
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByRole('button', { name: /Lead assigned to you/ }));
    expect(notificationsApi.markRead).toHaveBeenCalledWith('n1');
    expect(await screen.findByText('lead page')).toBeInTheDocument();
  });

  it('marks all read, and filters to unread ones', async () => {
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByRole('button', { name: 'Mark all read' }));
    await waitFor(() => expect(notificationsApi.markAllRead).toHaveBeenCalled());
    expect(await screen.findByText('1 marked as read')).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: 'Unread' }));
    await waitFor(() =>
      expect(notificationsApi.listNotifications).toHaveBeenLastCalledWith(
        expect.objectContaining({ unread: 'true' }),
      ),
    );
  });
});
