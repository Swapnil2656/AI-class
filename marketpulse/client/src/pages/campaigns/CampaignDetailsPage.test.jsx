import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as campaignsApi from '../../features/campaigns/campaigns.api.js';
import { makeUser, renderWithAuth } from '../../test/renderWithAuth.jsx';
import CampaignDetailsPage from './CampaignDetailsPage.jsx';

vi.mock('../../features/campaigns/campaigns.api.js');
vi.mock('../../features/companies/companies.api.js');

const company = (id, name, intentScore) => ({
  _id: id,
  name,
  industry: 'Jewellery',
  location: 'India',
  size: 'Medium',
  intentScore,
  intentLevel: intentScore >= 70 ? 'High' : 'Medium',
});

const campaign = (canEdit) => ({
  _id: 'k1',
  name: 'Jewellery India push',
  description: 'Spec example',
  status: 'Active',
  targetIndustries: ['Jewellery'],
  targetLocations: ['India'],
  targetSizes: ['Medium', 'Large'],
  minIntentScore: 60,
  startDate: '2026-12-01T00:00:00.000Z',
  endDate: '2026-12-31T00:00:00.000Z',
  targetConversions: 4,
  createdBy: { name: 'Farhan Ali' },
  canEdit,
  analytics: {
    targetedCompanies: 3,
    contactsTargeted: 7,
    enquiries: 5,
    convertedLeads: 2,
    companiesConverted: 1,
    conversionRate: 33.3,
    targetConversions: 4,
    targetReached: false,
    trend: [
      { week: '2026-11-30', enquiries: 2, conversions: 0 },
      { week: '2026-12-07', enquiries: 3, conversions: 2 },
    ],
  },
});

const renderPage = (role, canEdit, tab = 'performance') => {
  campaignsApi.getCampaign.mockResolvedValue(campaign(canEdit));
  return renderWithAuth(
    <Routes>
      <Route path="/campaigns/:id" element={<CampaignDetailsPage />} />
    </Routes>,
    { route: `/campaigns/k1?tab=${tab}`, auth: { user: makeUser(role) } },
  );
};

beforeEach(() => {
  campaignsApi.listMatchingCompanies.mockResolvedValue({
    items: [
      { ...company('c1', 'Gold Leaf', 90), alreadyAdded: true },
      { ...company('c2', 'Ruby Retail', 75), alreadyAdded: false },
      { ...company('c3', 'Silver Line', 62), alreadyAdded: false },
    ],
    meta: { page: 1, limit: 10, total: 3, totalPages: 1 },
  });
  campaignsApi.listAccounts.mockResolvedValue({
    items: [
      {
        _id: 'a1',
        company: company('c1', 'Gold Leaf', 90),
        addedBy: { name: 'Farhan Ali' },
        createdAt: '2026-12-02T10:00:00.000Z',
      },
    ],
    meta: { page: 1, limit: 10, total: 1, totalPages: 1 },
  });
  campaignsApi.addAccounts.mockResolvedValue({ added: 2, alreadyAdded: 0 });
  campaignsApi.removeAccount.mockResolvedValue({ removed: true });
});

describe('CampaignDetailsPage', () => {
  it('shows the KPI cards, target criteria and weekly trend', async () => {
    renderPage('sales_manager', false);
    const kpis = await screen.findByLabelText('Campaign performance');
    expect(kpis).toHaveTextContent('Targeted companies3');
    expect(kpis).toHaveTextContent('Contacts targeted7');
    expect(kpis).toHaveTextContent('Enquiries5');
    expect(kpis).toHaveTextContent('Converted leads2Target 4');
    expect(kpis).toHaveTextContent('Conversion rate33.3%1 of 3 companies converted');
    expect(screen.getByRole('progressbar', { name: 'Progress to target' })).toHaveAttribute(
      'aria-valuenow',
      '2',
    );
    expect(screen.getByText('Medium, Large')).toBeInTheDocument();
    expect(screen.getByText('60+')).toBeInTheDocument();
    const trend = screen.getByRole('table', { name: 'Enquiries and converted leads per week' });
    expect(within(trend).getAllByRole('row')).toHaveLength(3);
    // Read-only for a Sales Manager.
    expect(screen.queryByRole('button', { name: 'Edit' })).not.toBeInTheDocument();
  });

  it('shows a read-only audience to a Sales Manager', async () => {
    renderPage('sales_manager', false, 'audience');
    expect(await screen.findByRole('link', { name: 'Gold Leaf' })).toBeInTheDocument();
    expect(screen.queryByRole('table', { name: 'Matching companies' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /remove/i })).not.toBeInTheDocument();
    expect(campaignsApi.listMatchingCompanies).not.toHaveBeenCalled();
  });

  it('lets the creator add matching companies and remove one', async () => {
    const user = userEvent.setup();
    renderPage('marketing_manager', true, 'audience');
    expect(await screen.findByRole('button', { name: 'Edit' })).toBeInTheDocument();

    const matching = await screen.findByRole('table', { name: 'Matching companies' });
    await within(matching).findByText('Ruby Retail');
    // Gold Leaf is already in the campaign: no checkbox.
    expect(within(matching).queryByRole('checkbox', { name: 'Select Gold Leaf' })).toBeNull();
    expect(within(matching).getByText('Added')).toBeInTheDocument();

    const add = screen.getByRole('button', { name: 'Add selected (0)' });
    expect(add).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'Select page' }));
    await user.click(screen.getByRole('button', { name: 'Add selected (2)' }));
    await waitFor(() => expect(campaignsApi.addAccounts).toHaveBeenCalledWith('k1', ['c2', 'c3']));
    expect(await screen.findByText('2 companies added to the campaign')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Remove Gold Leaf' }));
    await waitFor(() => expect(campaignsApi.removeAccount).toHaveBeenCalledWith('k1', 'c1'));
  });
});
