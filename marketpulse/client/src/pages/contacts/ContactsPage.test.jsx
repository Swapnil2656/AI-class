import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as companiesApi from '../../features/companies/companies.api.js';
import * as contactsApi from '../../features/contacts/contacts.api.js';
import { makeUser, renderWithAuth } from '../../test/renderWithAuth.jsx';
import ContactsPage from './ContactsPage.jsx';

vi.mock('../../features/contacts/contacts.api.js');
vi.mock('../../features/companies/companies.api.js');

const priya = {
  _id: 'p1',
  firstName: 'Priya',
  lastName: 'Shah',
  email: 'priya@mine.example',
  phone: '+91 98765 43210',
  designation: 'CEO',
  company: { _id: 'c1', name: 'Mine Co' },
};

const renderPage = (role, route = '/contacts') =>
  renderWithAuth(
    <Routes>
      <Route path="/contacts" element={<ContactsPage />} />
    </Routes>,
    { route, auth: { user: makeUser(role) } },
  );

beforeEach(() => {
  contactsApi.listContacts.mockResolvedValue({
    items: [priya],
    meta: { page: 1, limit: 20, total: 1, totalPages: 1 },
  });
  contactsApi.deleteContact.mockResolvedValue({ _id: 'p1' });
  companiesApi.getCompany.mockResolvedValue({ _id: 'c1', name: 'Mine Co' });
});

describe('ContactsPage', () => {
  it('lists contacts with their company', async () => {
    renderPage('admin');
    const row = (await screen.findByText('Priya Shah')).closest('tr');
    expect(within(row).getByRole('link', { name: 'priya@mine.example' })).toHaveAttribute(
      'href',
      'mailto:priya@mine.example',
    );
    expect(within(row).getByRole('link', { name: 'Mine Co' })).toHaveAttribute(
      'href',
      '/companies/c1',
    );
  });

  it('is read-only for a Marketing Manager', async () => {
    renderPage('marketing_manager');
    await screen.findByText('Priya Shah');
    expect(
      screen.queryByRole('button', { name: /add contact|edit|delete/i }),
    ).not.toBeInTheDocument();
  });

  it('lets a Sales Rep add and edit but not delete', async () => {
    renderPage('sales_rep');
    await screen.findByText('Priya Shah');
    expect(screen.getByRole('button', { name: '+ Add contact' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Edit Priya Shah' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Delete Priya Shah' })).not.toBeInTheDocument();
  });

  it('lets a Sales Manager delete after confirmation', async () => {
    renderPage('sales_manager');
    await userEvent.click(await screen.findByRole('button', { name: 'Delete Priya Shah' }));
    const dialog = screen.getByRole('dialog', { name: 'Delete contact?' });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(contactsApi.deleteContact.mock.calls[0]?.[0]).toBe('p1'));
    expect(await screen.findByText('Priya Shah has been deleted')).toBeInTheDocument();
  });

  it('filters by the company in the URL and shows its name', async () => {
    renderPage('admin', '/contacts?companyId=c1');
    await screen.findByText('Priya Shah');
    expect(contactsApi.listContacts).toHaveBeenCalledWith(
      expect.objectContaining({ companyId: 'c1' }),
    );
    expect(
      await screen.findByRole('button', { name: 'Change company (Mine Co)' }),
    ).toBeInTheDocument();
  });

  it('requires a company when adding a contact', async () => {
    renderPage('admin');
    await userEvent.click(await screen.findByRole('button', { name: '+ Add contact' }));
    const dialog = screen.getByRole('dialog', { name: 'Add contact' });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Add contact' }));
    expect(await within(dialog).findByText('Choose a company')).toBeInTheDocument();
    expect(within(dialog).getByText('First name is required')).toBeInTheDocument();
    expect(contactsApi.createContact).not.toHaveBeenCalled();
  });
});
