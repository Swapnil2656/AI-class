import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as tasksApi from '../../features/tasks/tasks.api.js';
import * as usersApi from '../../features/users/users.api.js';
import { makeUser, renderWithAuth } from '../../test/renderWithAuth.jsx';
import TasksPage from './TasksPage.jsx';

vi.mock('../../features/tasks/tasks.api.js');
vi.mock('../../features/users/users.api.js');
vi.mock('../../features/companies/companies.api.js');

const HOUR = 60 * 60 * 1000;
const call = {
  _id: 't1',
  title: 'Call Priya',
  description: 'Discuss pricing',
  status: 'Pending',
  dueDate: new Date(Date.now() + 5 * HOUR).toISOString(),
  assignedTo: { _id: 'id-sales_rep', name: 'Test sales_rep' },
  createdBy: { _id: 'id-sales_manager', name: 'Meera' },
  lead: { _id: 'l1', title: 'Mine ERP' },
  company: { _id: 'c1', name: 'Mine Co' },
};
const late = {
  ...call,
  _id: 't2',
  title: 'Send brochure',
  description: '',
  lead: null,
  company: null,
  status: 'Overdue',
  dueDate: new Date(Date.now() - 3 * HOUR).toISOString(),
  createdBy: { _id: 'id-sales_rep' },
};
const page = (items) => ({
  items,
  meta: { page: 1, limit: 20, total: items.length, totalPages: 1 },
});

const renderPage = (role, route = '/tasks') =>
  renderWithAuth(
    <Routes>
      <Route path="/tasks" element={<TasksPage />} />
    </Routes>,
    { route, auth: { user: makeUser(role) } },
  );

beforeEach(() => {
  tasksApi.listTasks.mockImplementation(async ({ view }) =>
    page(view === 'overdue' ? [late] : view === 'pending' ? [call] : []),
  );
  tasksApi.updateTask.mockImplementation(async (id, body) => ({ ...call, ...body }));
  tasksApi.createTask.mockImplementation(async (body) => ({ ...call, ...body, _id: 't9' }));
  usersApi.listUsers.mockResolvedValue(page([{ _id: 'r2', name: 'Sneha Pillai' }]));
});

describe('TasksPage', () => {
  it('shows pending tasks with their links, and the overdue tab', async () => {
    const user = userEvent.setup();
    renderPage('sales_rep');
    const row = (await screen.findByText('Call Priya')).closest('tr');
    expect(row).toHaveTextContent('Discuss pricing');
    expect(within(row).getByRole('link', { name: 'Mine ERP' })).toHaveAttribute(
      'href',
      '/leads/l1',
    );
    expect(within(row).getByRole('link', { name: 'Mine Co' })).toHaveAttribute(
      'href',
      '/companies/c1',
    );
    expect(tasksApi.listTasks).toHaveBeenCalledWith(expect.objectContaining({ view: 'pending' }));
    // A rep's tasks are always their own: no assignee column or filter.
    expect(screen.queryByText('Assigned to')).not.toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: 'Overdue' }));
    const lateRow = (await screen.findByText('Send brochure')).closest('tr');
    // The status column, and the same badge under the title on small screens.
    expect(within(lateRow).getAllByText('Overdue')).toHaveLength(2);
  });

  it('marks a task complete', async () => {
    const user = userEvent.setup();
    renderPage('sales_rep');
    await user.click(await screen.findByRole('button', { name: 'Mark “Call Priya” complete' }));
    await waitFor(() =>
      expect(tasksApi.updateTask).toHaveBeenCalledWith('t1', { status: 'Completed' }),
    );
    expect(await screen.findByText('“Call Priya” marked complete')).toBeInTheDocument();
  });

  it('lets a rep delete only the tasks they created', async () => {
    const user = userEvent.setup();
    renderPage('sales_rep');
    await screen.findByText('Call Priya'); // created by the manager
    expect(screen.queryByRole('button', { name: /^Delete/ })).not.toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: 'Overdue' }));
    // Created by the rep.
    expect(
      await screen.findByRole('button', { name: 'Delete “Send brochure”' }),
    ).toBeInTheDocument();
  });

  it('creates a task for a team member as a Sales Manager', async () => {
    const user = userEvent.setup();
    renderPage('sales_manager');
    await screen.findByText('Call Priya');
    expect(screen.getByRole('columnheader', { name: 'Assigned to' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: '+ New task' }));
    const dialog = within(screen.getByRole('dialog', { name: 'New task' }));
    await user.type(dialog.getByLabelText(/^Title/), 'Prepare demo');
    await user.clear(dialog.getByLabelText(/^Due/));
    await user.type(dialog.getByLabelText(/^Due/), '2026-12-24T15:30');
    await dialog.findByRole('option', { name: 'Sneha Pillai' });
    await user.selectOptions(dialog.getByLabelText('Assign to'), 'r2');
    await user.click(dialog.getByRole('button', { name: 'Create task' }));

    await waitFor(() => expect(tasksApi.createTask).toHaveBeenCalled());
    expect(tasksApi.createTask.mock.calls[0][0]).toEqual({
      title: 'Prepare demo',
      description: '',
      dueDate: new Date('2026-12-24T15:30').toISOString(),
      status: 'Pending',
      assignedTo: 'r2',
    });
    expect(usersApi.listUsers).toHaveBeenCalledWith(
      expect.objectContaining({ role: 'sales_rep', isActive: 'true' }),
    );
  });

  it('shows the server field error on the form', async () => {
    const user = userEvent.setup();
    tasksApi.createTask.mockRejectedValue({
      message: 'Request validation failed',
      details: [
        { field: 'assignedTo', message: 'must be you or an active sales rep in your team' },
      ],
    });
    renderPage('sales_manager');
    await user.click(await screen.findByRole('button', { name: '+ New task' }));
    const dialog = within(screen.getByRole('dialog'));
    await user.type(dialog.getByLabelText(/^Title/), 'Prepare demo');
    await user.click(dialog.getByRole('button', { name: 'Create task' }));
    expect(
      await dialog.findByText('Must be you or an active sales rep in your team'),
    ).toBeInTheDocument();
  });
});
