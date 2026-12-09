import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes, useLocation } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as leadsApi from '../../features/leads/leads.api.js';
import * as usersApi from '../../features/users/users.api.js';
import { makeUser, renderWithAuth } from '../../test/renderWithAuth.jsx';
import LeadsPage from './LeadsPage.jsx';

vi.mock('../../features/leads/leads.api.js');
vi.mock('../../features/users/users.api.js');

const lead = {
  _id: 'l1',
  title: 'Mine ERP rollout',
  company: { _id: 'c1', name: 'Mine Co' },
  contact: { _id: 'p1', firstName: 'Priya', lastName: 'Shah' },
  assignedTo: { _id: 'r1', name: 'Rahul Verma' },
  status: 'Qualified',
  estimatedValue: 500_000,
  nextFollowUpAt: '2020-01-10T00:00:00.000Z',
};

function LocationProbe() {
  return <p data-testid="location">{useLocation().search}</p>;
}

const renderPage = (role, route = '/leads') =>
  renderWithAuth(
    <Routes>
      <Route
        path="/leads"
        element={
          <>
            <LeadsPage />
            <LocationProbe />
          </>
        }
      />
    </Routes>,
    { route, auth: { user: makeUser(role) } },
  );

beforeEach(() => {
  leadsApi.listLeads.mockResolvedValue({
    items: [lead],
    meta: { page: 1, limit: 20, total: 1, totalPages: 1 },
  });
  usersApi.listUsers.mockResolvedValue({ items: [{ _id: 'r1', name: 'Rahul Verma' }], meta: {} });
});

describe('LeadsPage', () => {
  it('shows a rep "My leads" without an assignee filter', async () => {
    renderPage('sales_rep');
    expect(screen.getByRole('heading', { name: 'My leads' })).toBeInTheDocument();
    const row = (await screen.findByRole('link', { name: 'Mine ERP rollout' })).closest('tr');
    expect(within(row).getByText('Qualified')).toBeInTheDocument();
    expect(within(row).getByText('Priya Shah')).toBeInTheDocument();
    expect(within(row).getByText(/overdue/)).toBeInTheDocument();
    expect(screen.queryByLabelText('Assigned to')).not.toBeInTheDocument();
    expect(usersApi.listUsers).not.toHaveBeenCalled();
  });

  it('gives a Sales Manager status and assignee filters, kept in the URL', async () => {
    renderPage('sales_manager', '/leads?status=Qualified');
    await screen.findByRole('link', { name: 'Mine ERP rollout' });
    expect(leadsApi.listLeads).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'Qualified' }),
    );

    await screen.findByRole('option', { name: 'Rahul Verma' });
    await userEvent.selectOptions(screen.getByLabelText('Assigned to'), 'unassigned');
    expect(screen.getByTestId('location')).toHaveTextContent('assignedTo=unassigned');
    expect(leadsApi.listLeads).toHaveBeenLastCalledWith(
      expect.objectContaining({ status: 'Qualified', assignedTo: 'unassigned' }),
    );
  });

  it('sorts by value from the column header', async () => {
    renderPage('admin');
    await screen.findByRole('link', { name: 'Mine ERP rollout' });
    await userEvent.click(screen.getByRole('button', { name: 'Sort by Value' }));
    expect(screen.getByTestId('location')).toHaveTextContent('sort=estimatedValue');
  });
});
