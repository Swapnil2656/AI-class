import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiRequestError } from '../../../lib/apiClient.js';
import { makeUser, renderWithAuth } from '../../../test/renderWithAuth.jsx';
import * as companiesApi from '../companies.api.js';
import { CompanyFormModal } from './CompanyFormModal.jsx';

vi.mock('../companies.api.js');

const reps = [{ _id: 'r1', name: 'Rahul Rep' }];
const renderForm = (props = {}) => {
  const onClose = vi.fn();
  renderWithAuth(
    <CompanyFormModal open company={null} reps={reps} onClose={onClose} {...props} />,
    {
      auth: { user: makeUser('admin') },
    },
  );
  return { onClose };
};

const fill = async (fields) => {
  for (const [label, value] of Object.entries(fields)) {
    const input = screen.getByLabelText(new RegExp(`^${label}`));
    await userEvent.clear(input);
    await userEvent.type(input, value);
  }
};

beforeEach(() => {
  companiesApi.createCompany.mockResolvedValue({ _id: 'c9' });
  companiesApi.updateCompany.mockResolvedValue({ _id: 'c1' });
});

describe('CompanyFormModal', () => {
  it('shows field errors and does not submit an invalid form', async () => {
    renderForm();
    await fill({ Employees: '12.5', 'Annual revenue': 'lots' });
    await userEvent.click(screen.getByRole('button', { name: 'Add company' }));
    expect(await screen.findByText('Name is required')).toBeInTheDocument();
    expect(screen.getByText('Website is required')).toBeInTheDocument();
    expect(screen.getByText('Enter a whole number of employees')).toBeInTheDocument();
    expect(screen.getByText('Enter the annual revenue as a number')).toBeInTheDocument();
    expect(companiesApi.createCompany).not.toHaveBeenCalled();
  });

  it('sends numbers and an assigned rep, then closes', async () => {
    const { onClose } = renderForm();
    await fill({
      Name: 'Delta Diamonds',
      Website: 'delta.example',
      Industry: 'Jewellery',
      Location: 'Mumbai',
      Employees: '60',
      'Annual revenue': '12500000',
    });
    await userEvent.selectOptions(screen.getByLabelText('Assigned rep'), 'r1');
    await userEvent.click(screen.getByRole('button', { name: 'Add company' }));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(companiesApi.createCompany.mock.calls[0][0]).toEqual({
      name: 'Delta Diamonds',
      website: 'delta.example',
      industry: 'Jewellery',
      location: 'Mumbai',
      employeeCount: 60,
      annualRevenue: 12_500_000,
      status: 'Prospect',
      assignedTo: 'r1',
    });
  });

  it('puts a duplicate-domain error from the server on the website field', async () => {
    companiesApi.createCompany.mockRejectedValue(
      new ApiRequestError({
        status: 409,
        code: 'CONFLICT',
        message: 'A company with this website domain already exists',
        details: [{ field: 'website', message: 'another company already uses this domain' }],
      }),
    );
    const { onClose } = renderForm();
    await fill({
      Name: 'Acme Again',
      Website: 'acme.example',
      Industry: 'Retail',
      Location: 'Delhi',
      Employees: '5',
      'Annual revenue': '100',
    });
    await userEvent.click(screen.getByRole('button', { name: 'Add company' }));
    expect(await screen.findByText('Another company already uses this domain')).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('keeps an assignee outside the rep list when editing, and can unassign', async () => {
    const company = {
      _id: 'c1',
      name: 'Acme Corp',
      website: 'acme.example',
      industry: 'Jewellery',
      location: 'Mumbai',
      employeeCount: 300,
      annualRevenue: 50_000_000,
      status: 'Customer',
      assignedTo: { _id: 'r7', name: 'Other Team Rep' },
    };
    const { onClose } = renderForm({ company });
    expect(screen.getByLabelText('Assigned rep')).toHaveDisplayValue('Other Team Rep');
    await userEvent.selectOptions(screen.getByLabelText('Assigned rep'), '');
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(companiesApi.updateCompany).toHaveBeenCalledWith(
      'c1',
      expect.objectContaining({ assignedTo: null, employeeCount: 300 }),
    );
  });
});
