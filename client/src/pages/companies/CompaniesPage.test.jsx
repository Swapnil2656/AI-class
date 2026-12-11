import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes, useLocation } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as companiesApi from '../../features/companies/companies.api.js';
import * as usersApi from '../../features/users/users.api.js';
import { makeUser, renderWithAuth } from '../../test/renderWithAuth.jsx';
import CompaniesPage from './CompaniesPage.jsx';

vi.mock('../../features/companies/companies.api.js');
vi.mock('../../features/users/users.api.js');

const acme = {
  _id: 'c1',
  name: 'Acme Corp',
  domain: 'acme.example',
  website: 'acme.example',
  industry: 'Jewellery',
  location: 'Mumbai',
  size: 'Large',
  employeeCount: 300,
  annualRevenue: 50_000_000,
  status: 'Customer',
  intentScore: 82,
  intentLevel: 'High',
  assignedTo: { _id: 'r1', name: 'Rahul Rep' },
};

function LocationProbe() {
  const location = useLocation();
  return <p data-testid="location">{location.search}</p>;
}

const renderPage = (role, route = '/companies') =>
  renderWithAuth(
    <Routes>
      <Route
        path="/companies"
        element={
          <>
            <CompaniesPage />
            <LocationProbe />
          </>
        }
      />
    </Routes>,
    { route, auth: { user: makeUser(role) } },
  );

beforeEach(() => {
  companiesApi.listCompanies.mockResolvedValue({
    items: [acme],
    meta: { page: 1, limit: 20, total: 1, totalPages: 1 },
  });
  companiesApi.getCompanyFilters.mockResolvedValue({
    industries: ['Jewellery', 'Textiles'],
    locations: ['Mumbai'],
  });
  companiesApi.archiveCompany.mockResolvedValue({ ...acme, isArchived: true });
  usersApi.listUsers.mockResolvedValue({ items: [{ _id: 'r1', name: 'Rahul Rep' }], meta: {} });
});

describe('CompaniesPage', () => {
  it('lists companies sorted by intent by default, with intent and status badges', async () => {
    renderPage('admin');
    const row = (await screen.findByRole('link', { name: 'Acme Corp' })).closest('tr');
    expect(within(row).getByText('High')).toBeInTheDocument();
    expect(within(row).getByText('Customer')).toBeInTheDocument();
    expect(within(row).getByText('₹5Cr')).toBeInTheDocument();
    expect(companiesApi.listCompanies).toHaveBeenCalledWith(
      expect.objectContaining({ page: 1, limit: 20, sort: '-intentScore' }),
    );
    expect(screen.getByRole('link', { name: 'Acme Corp' })).toHaveAttribute(
      'href',
      '/companies/c1',
    );
  });

  it('shows add, edit and archive to an Admin', async () => {
    renderPage('admin');
    await screen.findByRole('link', { name: 'Acme Corp' });
    expect(screen.getByRole('button', { name: '+ Add company' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Edit Acme Corp' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Archive Acme Corp' })).toBeInTheDocument();
  });

  it('lets a Sales Manager add and edit but not archive', async () => {
    renderPage('sales_manager');
    await screen.findByRole('link', { name: 'Acme Corp' });
    expect(screen.getByRole('button', { name: '+ Add company' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Edit Acme Corp' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Archive Acme Corp' })).not.toBeInTheDocument();
  });

  it.each(['sales_rep', 'marketing_manager'])('is read-only for %s', async (role) => {
    renderPage(role);
    await screen.findByRole('link', { name: 'Acme Corp' });
    expect(screen.queryByRole('button', { name: /add company/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /edit|archive/i })).not.toBeInTheDocument();
    expect(usersApi.listUsers).not.toHaveBeenCalled();
  });

  it('reads filters from the URL and writes new ones back to it', async () => {
    renderPage('admin', '/companies?industry=Jewellery&page=2&sort=-annualRevenue');
    await screen.findByRole('link', { name: 'Acme Corp' });
    expect(companiesApi.listCompanies).toHaveBeenCalledWith(
      expect.objectContaining({ industry: 'Jewellery', page: 2, sort: '-annualRevenue' }),
    );

    await screen.findByRole('option', { name: 'Textiles' });
    await userEvent.selectOptions(screen.getByLabelText('Industry'), 'Textiles');
    expect(screen.getByTestId('location')).toHaveTextContent('industry=Textiles');
    expect(screen.getByTestId('location')).not.toHaveTextContent('page=');

    await userEvent.click(screen.getByRole('button', { name: 'Sort by Intent' }));
    expect(screen.getByTestId('location')).toHaveTextContent('sort=intentScore');
  });

  it('sends the search to the server after typing pauses', async () => {
    renderPage('admin');
    await screen.findByRole('link', { name: 'Acme Corp' });
    await userEvent.type(screen.getByRole('searchbox', { name: /search companies/i }), 'acm');
    await waitFor(() =>
      expect(companiesApi.listCompanies).toHaveBeenLastCalledWith(
        expect.objectContaining({ search: 'acm' }),
      ),
    );
  });

  it('archives after confirmation', async () => {
    renderPage('admin');
    await userEvent.click(await screen.findByRole('button', { name: 'Archive Acme Corp' }));
    const dialog = screen.getByRole('dialog', { name: 'Archive company?' });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Archive' }));
    // TanStack Query passes a context object as a second argument; only the id matters here.
    await waitFor(() => expect(companiesApi.archiveCompany.mock.calls[0]?.[0]).toBe('c1'));
    expect(await screen.findByText('Acme Corp has been archived')).toBeInTheDocument();
  });

  it('explains an empty filtered result and offers to clear the filters', async () => {
    companiesApi.listCompanies.mockResolvedValue({
      items: [],
      meta: { page: 1, limit: 20, total: 0, totalPages: 0 },
    });
    renderPage('admin', '/companies?status=Inactive');
    expect(await screen.findByText('No companies match these filters')).toBeInTheDocument();
    await userEvent.click(screen.getAllByRole('button', { name: 'Clear filters' })[0]);
    expect(screen.getByTestId('location')).not.toHaveTextContent('status=');
  });
});
