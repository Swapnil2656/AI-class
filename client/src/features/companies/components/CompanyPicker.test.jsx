import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { makeUser, renderWithAuth } from '../../../test/renderWithAuth.jsx';
import * as companiesApi from '../companies.api.js';
import { CompanyPicker } from './CompanyPicker.jsx';

vi.mock('../companies.api.js');

function Harness({ onChange }) {
  const [value, setValue] = useState(null);
  return (
    <>
      <label htmlFor="picker">Company</label>
      <CompanyPicker
        id="picker"
        value={value}
        onChange={(next) => {
          setValue(next);
          onChange(next);
        }}
      />
    </>
  );
}

beforeEach(() => {
  companiesApi.listCompanies.mockImplementation(async ({ search }) => ({
    items: [
      { _id: 'c1', name: 'Golden Leaf Works', domain: 'gl-works.example' },
      { _id: 'c2', name: 'Golden Leaf Jewels', domain: 'gl-jewels.example' },
    ].filter((c) => !search || c.name.toLowerCase().startsWith(search.toLowerCase())),
    meta: {},
  }));
});

describe('CompanyPicker', () => {
  it('searches by prefix and picks a result with the keyboard', async () => {
    const onChange = vi.fn();
    renderWithAuth(<Harness onChange={onChange} />, { auth: { user: makeUser('admin') } });
    const input = screen.getByRole('combobox', { name: 'Company' });

    await userEvent.type(input, 'golden leaf j');
    await waitFor(() =>
      expect(companiesApi.listCompanies).toHaveBeenLastCalledWith(
        expect.objectContaining({ search: 'golden leaf j', sort: 'name' }),
      ),
    );
    expect(await screen.findByRole('option', { name: /Golden Leaf Jewels/ })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: /Works/ })).not.toBeInTheDocument();

    await userEvent.keyboard('{Enter}');
    expect(onChange).toHaveBeenLastCalledWith({ _id: 'c2', name: 'Golden Leaf Jewels' });
    expect(screen.getByText('Golden Leaf Jewels')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: /change company/i }));
    expect(onChange).toHaveBeenLastCalledWith(null);
    expect(screen.getByRole('combobox', { name: 'Company' })).toBeInTheDocument();
  });

  it('picks a result with the mouse and says when nothing matches', async () => {
    const onChange = vi.fn();
    renderWithAuth(<Harness onChange={onChange} />, { auth: { user: makeUser('admin') } });
    await userEvent.click(screen.getByRole('combobox', { name: 'Company' }));
    await userEvent.click(await screen.findByRole('option', { name: /Golden Leaf Works/ }));
    expect(onChange).toHaveBeenLastCalledWith({ _id: 'c1', name: 'Golden Leaf Works' });

    await userEvent.click(screen.getByRole('button', { name: /change company/i }));
    await userEvent.type(screen.getByRole('combobox', { name: 'Company' }), 'zzz');
    expect(await screen.findByText('No companies found')).toBeInTheDocument();
  });

  it('says the search failed instead of "No companies found"', async () => {
    // A 4xx is not retried, so the error shows straight away.
    companiesApi.listCompanies.mockRejectedValue(
      Object.assign(new Error('Access denied'), { status: 403 }),
    );
    renderWithAuth(<Harness onChange={vi.fn()} />, { auth: { user: makeUser('admin') } });
    await userEvent.click(screen.getByRole('combobox', { name: 'Company' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Companies could not be loaded. Access denied',
    );
    expect(screen.queryByText('No companies found')).not.toBeInTheDocument();
  });
});
