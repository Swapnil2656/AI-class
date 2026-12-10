import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as companiesApi from '../companies.api.js';
import { makeUser, renderWithAuth } from '../../../test/renderWithAuth.jsx';
import { CompanyPicker } from './CompanyPicker.jsx';

vi.mock('../companies.api.js');

const renderPicker = (onChange = vi.fn()) =>
  renderWithAuth(
    <>
      <label htmlFor="picker">Company</label>
      <CompanyPicker id="picker" value={null} onChange={onChange} />
    </>,
    { auth: { user: makeUser('admin') } },
  );

beforeEach(() => {
  companiesApi.listCompanies.mockReset();
});

describe('CompanyPicker', () => {
  it('lets the keyboard pick a company', async () => {
    companiesApi.listCompanies.mockResolvedValue({
      items: [
        { _id: 'c1', name: 'ABC Jewels', domain: 'abc.example' },
        { _id: 'c2', name: 'ABC Traders', domain: 'abct.example' },
      ],
      meta: {},
    });
    const onChange = vi.fn();
    renderPicker(onChange);
    const input = screen.getByRole('combobox', { name: 'Company' });
    await userEvent.type(input, 'ABC');
    expect(await screen.findByRole('option', { name: /ABC Traders/ })).toBeInTheDocument();

    await userEvent.keyboard('{ArrowDown}{Enter}');
    expect(onChange).toHaveBeenCalledWith({ _id: 'c2', name: 'ABC Traders' });
  });

  it('says the search failed instead of "No companies found"', async () => {
    companiesApi.listCompanies.mockRejectedValue(
      Object.assign(new Error('Access denied'), { status: 403 }),
    );
    renderPicker();
    await userEvent.click(screen.getByRole('combobox', { name: 'Company' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Companies could not be loaded. Access denied',
    );
    expect(screen.queryByText('No companies found')).not.toBeInTheDocument();
  });
});
