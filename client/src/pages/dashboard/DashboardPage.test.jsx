import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as analyticsApi from '../../features/analytics/analytics.api.js';
import { makeUser, renderWithAuth } from '../../test/renderWithAuth.jsx';
import DashboardPage from './DashboardPage.jsx';

vi.mock('../../features/analytics/analytics.api.js');

const STATUSES = ['New', 'Contacted', 'Qualified', 'Proposal', 'Negotiation', 'Converted', 'Lost'];
const months = (counts) =>
  counts.map((count, i) => ({ month: `2026-${String(i + 1).padStart(2, '0')}`, count }));

const adminDashboard = {
  role: 'admin',
  metrics: {
    totalCompanies: 4,
    totalContacts: 5,
    totalLeads: 9,
    highIntentAccounts: 2,
    activeCampaigns: 1,
    convertedLeads: 3,
    conversionRate: 33.3,
    revenuePipeline: 1450000,
  },
  charts: {
    leadsByStatus: STATUSES.map((status, i) => ({ status, count: i === 1 ? 0 : 1 })),
    monthlyLeads: months([0, 0, 2, 0, 0, 1, 0, 0, 0, 0, 0, 6]),
    companiesByIndustry: [
      { industry: 'Jewellery', count: 2 },
      { industry: 'Retail', count: 2 },
    ],
    highIntentCompanies: [{ _id: 'c3', name: 'C3 Mart', industry: 'Retail', intentScore: 90 }],
    campaignPerformance: [
      {
        _id: 'k1',
        name: 'Spring',
        status: 'Active',
        targetedCompanies: 2,
        enquiries: 4,
        convertedLeads: 2,
        conversionRate: 100,
        targetConversions: 2,
      },
    ],
    repPerformance: [
      {
        _id: 'r1',
        name: 'Asha Rep',
        totalLeads: 4,
        convertedLeads: 1,
        conversionRate: 25,
        pipelineValue: 300000,
      },
    ],
  },
};

const repDashboard = {
  role: 'sales_rep',
  metrics: {
    totalCompanies: 2,
    totalContacts: 3,
    highIntentAccounts: 0,
    totalLeads: 0,
    convertedLeads: 0,
    conversionRate: 0,
    revenuePipeline: 0,
  },
  charts: {
    leadsByStatus: STATUSES.map((status) => ({ status, count: 0 })),
    monthlyLeads: months(Array(12).fill(0)),
    companiesByIndustry: [{ industry: 'Jewellery', count: 2 }],
    highIntentCompanies: [],
  },
};

const renderAs = (role) =>
  renderWithAuth(<DashboardPage />, { route: '/dashboard', auth: { user: makeUser(role) } });

// "Companies by industry" is not among the loading placeholders, so it marks loaded data.
const loaded = () => screen.findByRole('region', { name: 'Companies by industry' });
const metric = (label) => screen.getByText(label, { selector: 'dt' }).parentElement;

beforeEach(() => {
  analyticsApi.getDashboard.mockReset();
});

describe('DashboardPage', () => {
  it('shows all eight metrics from the server for an Admin', async () => {
    analyticsApi.getDashboard.mockResolvedValue(adminDashboard);
    renderAs('admin');

    await loaded();
    expect(screen.getByText('Every company, lead and campaign.')).toBeInTheDocument();
    expect(screen.getByLabelText('Key metrics').querySelectorAll('dt')).toHaveLength(8);
    expect(metric('Leads')).toHaveTextContent('9');
    expect(metric('Active campaigns')).toHaveTextContent('1');
    expect(metric('Conversion rate')).toHaveTextContent('33.3%');
    expect(metric('Conversion rate')).toHaveTextContent('3 of 9 leads');
    expect(metric('Revenue pipeline')).toHaveTextContent('₹14.5L');
    expect(metric('Revenue pipeline')).toHaveTextContent('₹14,50,000 in open leads');
  });

  it('shows all six charts for an Admin', async () => {
    analyticsApi.getDashboard.mockResolvedValue(adminDashboard);
    renderAs('admin');
    await loaded();

    for (const title of [
      'Leads by status',
      'Monthly lead generation',
      'Companies by industry',
      'High-intent companies',
      'Campaign performance',
      'Sales rep performance',
    ]) {
      expect(screen.getByRole('region', { name: title })).toBeInTheDocument();
    }
  });

  it('shows the same numbers as a table, all statuses included', async () => {
    analyticsApi.getDashboard.mockResolvedValue(adminDashboard);
    renderAs('admin');
    await loaded();
    const chart = screen.getByRole('region', { name: 'Leads by status' });

    await userEvent.click(within(chart).getByRole('button', { name: /Table/ }));
    const table = within(chart).getByRole('table', { name: 'Leads by status' });
    const rows = within(table).getAllByRole('row').slice(1);
    expect(rows.map((r) => r.textContent)).toEqual([
      'New1',
      'Contacted0',
      'Qualified1',
      'Proposal1',
      'Negotiation1',
      'Converted1',
      'Lost1',
    ]);

    await userEvent.click(within(chart).getByRole('button', { name: /Chart/ }));
    expect(within(chart).queryByRole('table')).not.toBeInTheDocument();
  });

  it('formats rep performance and months in the tables', async () => {
    analyticsApi.getDashboard.mockResolvedValue(adminDashboard);
    renderAs('admin');
    await loaded();
    const reps = screen.getByRole('region', { name: 'Sales rep performance' });
    await userEvent.click(within(reps).getByRole('button', { name: /Table/ }));
    expect(within(reps).getByRole('row', { name: /Asha Rep/ })).toHaveTextContent(
      'Asha Rep4125%₹3L',
    );

    const monthly = screen.getByRole('region', { name: 'Monthly lead generation' });
    await userEvent.click(within(monthly).getByRole('button', { name: /Table/ }));
    expect(within(monthly).getByRole('row', { name: /Dec ’26/ })).toHaveTextContent(
      /^Dec ’26\s*6$/,
    );
  });

  it("hides widgets the server leaves out of a rep's dashboard and shows empty states", async () => {
    analyticsApi.getDashboard.mockResolvedValue(repDashboard);
    renderAs('sales_rep');

    await loaded();
    expect(screen.getByText('Your companies, contacts and leads.')).toBeInTheDocument();
    expect(screen.queryByText('Active campaigns')).not.toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Campaign performance' })).not.toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Sales rep performance' })).not.toBeInTheDocument();

    const byStatus = screen.getByRole('region', { name: 'Leads by status' });
    expect(within(byStatus).getByText('Leads appear here once they are created.')).toBeVisible();
    expect(within(byStatus).queryByRole('button', { name: /Table/ })).not.toBeInTheDocument();
    expect(screen.getByText('No company has reached high intent yet.')).toBeInTheDocument();
  });

  it('offers a retry when the dashboard cannot be loaded', async () => {
    analyticsApi.getDashboard.mockRejectedValueOnce(Object.assign(new Error('x'), { status: 403 }));
    analyticsApi.getDashboard.mockResolvedValue(repDashboard);
    renderAs('sales_rep');

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'The dashboard could not be loaded.',
    );
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await loaded()).toBeInTheDocument();
  });
});
