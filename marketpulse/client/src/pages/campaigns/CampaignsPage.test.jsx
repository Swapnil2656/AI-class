import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as campaignsApi from '../../features/campaigns/campaigns.api.js';
import * as companiesApi from '../../features/companies/companies.api.js';
import { makeUser, renderWithAuth } from '../../test/renderWithAuth.jsx';
import CampaignsPage from './CampaignsPage.jsx';

vi.mock('../../features/campaigns/campaigns.api.js');
vi.mock('../../features/companies/companies.api.js');

const spec = {
  _id: 'k1',
  name: 'Jewellery India push',
  status: 'Active',
  targetIndustries: ['Jewellery'],
  targetLocations: ['India'],
  targetSizes: ['Medium', 'Large'],
  minIntentScore: 60,
  startDate: '2026-12-01T00:00:00.000Z',
  endDate: '2026-12-31T00:00:00.000Z',
  targetedCompanies: 4,
  createdBy: { name: 'Farhan Ali' },
};

const renderPage = (role) =>
  renderWithAuth(
    <Routes>
      <Route path="/campaigns" element={<CampaignsPage />} />
      <Route path="/campaigns/:id" element={<p>campaign details</p>} />
    </Routes>,
    { route: '/campaigns', auth: { user: makeUser(role) } },
  );

beforeEach(() => {
  campaignsApi.listCampaigns.mockResolvedValue({
    items: [spec],
    meta: { page: 1, limit: 20, total: 1, totalPages: 1 },
  });
  companiesApi.getCompanyFilters.mockResolvedValue({
    industries: ['Healthcare', 'Jewellery'],
    locations: ['India', 'Mumbai'],
  });
  campaignsApi.createCampaign.mockResolvedValue({ ...spec, _id: 'k2' });
});

describe('CampaignsPage', () => {
  it('lists campaigns with their target, status, dates and companies', async () => {
    renderPage('sales_manager');
    const row = (await screen.findByRole('link', { name: 'Jewellery India push' })).closest('tr');
    expect(row).toHaveTextContent('Jewellery · India · Medium, Large · intent ≥ 60');
    expect(within(row).getByText('Active')).toBeInTheDocument();
    expect(row).toHaveTextContent('4');
    // Sales Managers read campaigns only.
    expect(screen.queryByRole('button', { name: /new campaign/i })).not.toBeInTheDocument();
  });

  it('creates the Spec example campaign and opens it', async () => {
    const user = userEvent.setup();
    renderPage('marketing_manager');
    await user.click(await screen.findByRole('button', { name: '+ New campaign' }));

    const dialog = await screen.findByRole('dialog', { name: 'New campaign' });
    await user.type(within(dialog).getByLabelText(/^name/i), 'Jewellery India push');
    await user.click(await within(dialog).findByRole('checkbox', { name: 'Jewellery' }));
    await user.click(within(dialog).getByRole('checkbox', { name: 'India' }));
    await user.click(within(dialog).getByRole('checkbox', { name: /^Medium/ }));
    await user.click(within(dialog).getByRole('checkbox', { name: /^Large/ }));
    const minIntent = within(dialog).getByLabelText(/minimum intent score/i);
    await user.clear(minIntent);
    await user.type(minIntent, '60');
    await user.type(within(dialog).getByLabelText(/start date/i), '2026-12-01');
    await user.type(within(dialog).getByLabelText(/end date/i), '2026-12-31');
    await user.click(within(dialog).getByRole('button', { name: 'Create campaign' }));

    await waitFor(() =>
      expect(campaignsApi.createCampaign).toHaveBeenCalledWith({
        name: 'Jewellery India push',
        description: '',
        targetIndustries: ['Jewellery'],
        targetLocations: ['India'],
        targetSizes: ['Medium', 'Large'],
        minIntentScore: 60,
        startDate: '2026-12-01',
        endDate: '2026-12-31',
        status: 'Draft',
        targetConversions: null,
      }),
    );
    expect(await screen.findByText('campaign details')).toBeInTheDocument();
  });

  it('checks the dates and score before sending', async () => {
    const user = userEvent.setup();
    renderPage('admin');
    await user.click(await screen.findByRole('button', { name: '+ New campaign' }));
    const dialog = await screen.findByRole('dialog');
    await user.type(within(dialog).getByLabelText(/^name/i), 'Backwards');
    const minIntent = within(dialog).getByLabelText(/minimum intent score/i);
    await user.clear(minIntent);
    await user.type(minIntent, '101');
    await user.type(within(dialog).getByLabelText(/start date/i), '2026-12-10');
    await user.type(within(dialog).getByLabelText(/end date/i), '2026-12-01');
    await user.click(within(dialog).getByRole('button', { name: 'Create campaign' }));

    expect(
      await within(dialog).findByText('End date must not be before the start date'),
    ).toBeInTheDocument();
    expect(within(dialog).getByText('Enter a whole number from 0 to 100')).toBeInTheDocument();
    expect(campaignsApi.createCampaign).not.toHaveBeenCalled();
  });
});
