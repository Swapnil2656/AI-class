import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as contactsApi from '../../features/contacts/contacts.api.js';
import * as leadsApi from '../../features/leads/leads.api.js';
import * as tasksApi from '../../features/tasks/tasks.api.js';
import * as usersApi from '../../features/users/users.api.js';
import { makeUser, renderWithAuth } from '../../test/renderWithAuth.jsx';
import LeadDetailsPage from './LeadDetailsPage.jsx';

vi.mock('../../features/leads/leads.api.js');
vi.mock('../../features/contacts/contacts.api.js');
vi.mock('../../features/users/users.api.js');
vi.mock('../../features/tasks/tasks.api.js');

const lead = {
  _id: 'l1',
  title: 'Mine ERP rollout',
  company: { _id: 'c1', name: 'Mine Co' },
  contact: { _id: 'p1', firstName: 'Priya', lastName: 'Shah' },
  assignedTo: { _id: 'r1', name: 'Rahul Verma' },
  status: 'Qualified',
  source: 'manual',
  estimatedValue: 500_000,
  nextFollowUpAt: '2026-12-20T00:00:00.000Z',
  convertedAt: null,
  updatedAt: '2026-12-09T10:00:00.000Z',
  notes: [
    {
      _id: 'n1',
      text: 'Intro call done',
      author: { name: 'Rahul Verma' },
      createdAt: '2026-12-01T09:30:00.000Z',
    },
    {
      _id: 'n2',
      text: 'Sent pricing',
      author: { name: 'Meera Iyer' },
      createdAt: '2026-12-05T14:00:00.000Z',
    },
  ],
};

const renderPage = (role) =>
  renderWithAuth(
    <Routes>
      <Route path="/leads/:id" element={<LeadDetailsPage />} />
      <Route path="/leads" element={<p>leads list</p>} />
    </Routes>,
    { route: '/leads/l1', auth: { user: makeUser(role) } },
  );

beforeEach(() => {
  leadsApi.getLead.mockResolvedValue(lead);
  contactsApi.listContacts.mockResolvedValue({
    items: [
      { _id: 'p1', firstName: 'Priya', lastName: 'Shah' },
      { _id: 'p2', firstName: 'Neha', lastName: 'Kapoor' },
    ],
    meta: {},
  });
  usersApi.listUsers.mockResolvedValue({
    items: [
      { _id: 'r1', name: 'Rahul Verma' },
      { _id: 'r2', name: 'Sneha Pillai' },
    ],
    meta: {},
  });
  leadsApi.updateLead.mockImplementation(async (id, body) => ({
    ...lead,
    ...body,
    updatedAt: 'later',
  }));
});

describe('LeadDetailsPage', () => {
  it('shows notes newest first with author and time', async () => {
    renderPage('sales_rep');
    const notes = within(await screen.findByRole('region', { name: 'Notes and interactions' }));
    const items = notes.getAllByRole('listitem');
    expect(items[0]).toHaveTextContent('Sent pricing');
    expect(items[0]).toHaveTextContent('Meera Iyer');
    expect(items[0]).toHaveTextContent('5 Dec 2026');
    expect(items[1]).toHaveTextContent('Rahul Verma');
  });

  it('labels the message of a website enquiry, which no user wrote', async () => {
    leadsApi.getLead.mockResolvedValue({
      ...lead,
      source: 'website_enquiry',
      notes: [
        { _id: 'n0', text: 'Need a quote', author: null, createdAt: '2026-12-01T08:00:00.000Z' },
      ],
    });
    renderPage('sales_rep');
    const notes = within(await screen.findByRole('region', { name: 'Notes and interactions' }));
    expect(notes.getByRole('listitem')).toHaveTextContent('Need a quote');
    expect(notes.getByRole('listitem')).toHaveTextContent('Website enquiry ·');
  });

  it('adds a note and refuses an empty one', async () => {
    leadsApi.addLeadNote.mockResolvedValue({
      ...lead,
      notes: [
        ...lead.notes,
        {
          _id: 'n3',
          text: 'Demo booked',
          author: { name: 'Test sales_rep' },
          createdAt: new Date().toISOString(),
        },
      ],
    });
    renderPage('sales_rep');
    await userEvent.click(await screen.findByRole('button', { name: 'Add note' }));
    expect(screen.getByText('Write a note first')).toBeInTheDocument();
    expect(leadsApi.addLeadNote).not.toHaveBeenCalled();

    await userEvent.type(screen.getByLabelText('New note'), 'Demo booked');
    await userEvent.click(screen.getByRole('button', { name: 'Add note' }));
    await waitFor(() => expect(leadsApi.addLeadNote).toHaveBeenCalledWith('l1', 'Demo booked'));
    expect(await screen.findByText('Demo booked')).toBeInTheDocument();
    expect(screen.getByLabelText('New note')).toHaveValue('');
  });

  it('lets a rep update status, value and follow-up but not the assignee or delete', async () => {
    renderPage('sales_rep');
    await screen.findByRole('heading', { name: 'Mine ERP rollout' });
    expect(screen.queryByLabelText('Assigned rep')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Delete' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Save changes' })).toBeDisabled();

    await userEvent.selectOptions(screen.getByLabelText(/^Status/), 'Converted');
    await userEvent.clear(screen.getByLabelText(/^Estimated value/));
    await userEvent.type(screen.getByLabelText(/^Estimated value/), '650000');
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }));

    await waitFor(() => expect(leadsApi.updateLead).toHaveBeenCalled());
    const [id, body] = leadsApi.updateLead.mock.calls[0];
    expect(id).toBe('l1');
    expect(body).toEqual({
      title: 'Mine ERP rollout',
      status: 'Converted',
      estimatedValue: 650_000,
      nextFollowUpAt: '2026-12-20',
      contact: 'p1',
    });
  });

  it('lets a Sales Manager reassign and delete', async () => {
    leadsApi.deleteLead.mockResolvedValue({ _id: 'l1' });
    renderPage('sales_manager');
    await screen.findByRole('option', { name: 'Sneha Pillai' });
    await userEvent.selectOptions(screen.getByLabelText('Assigned rep'), 'r2');
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    await waitFor(() =>
      expect(leadsApi.updateLead.mock.calls[0][1]).toMatchObject({ assignedTo: 'r2' }),
    );

    await userEvent.click(screen.getByRole('button', { name: 'Delete' }));
    const dialog = screen.getByRole('dialog', { name: 'Delete lead?' });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Delete' }));
    expect(await screen.findByText('leads list')).toBeInTheDocument();
  });

  it('shows "Lead not found" for a 404', async () => {
    leadsApi.getLead.mockRejectedValue(Object.assign(new Error('Lead not found'), { status: 404 }));
    renderPage('sales_rep');
    expect(await screen.findByText('Lead not found')).toBeInTheDocument();
  });

  it('adds a follow-up task linked to the lead and its company', async () => {
    const user = userEvent.setup();
    tasksApi.createTask.mockImplementation(async (body) => ({ _id: 't1', ...body }));
    renderPage('sales_rep');
    await user.click(await screen.findByRole('button', { name: '+ Add follow-up task' }));
    const dialog = within(screen.getByRole('dialog', { name: 'Add follow-up task' }));
    expect(dialog.getByText('Mine ERP rollout · Mine Co')).toBeInTheDocument();
    await user.type(dialog.getByLabelText(/^Title/), 'Call about the proposal');
    await user.click(dialog.getByRole('button', { name: 'Create task' }));

    await waitFor(() => expect(tasksApi.createTask).toHaveBeenCalled());
    expect(tasksApi.createTask.mock.calls[0][0]).toMatchObject({
      title: 'Call about the proposal',
      status: 'Pending',
      lead: 'l1',
      company: 'c1',
    });
    expect(tasksApi.createTask.mock.calls[0][0]).not.toHaveProperty('assignedTo');
  });
});
