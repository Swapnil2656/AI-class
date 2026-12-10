import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { makeUser, renderWithAuth } from '../../../test/renderWithAuth.jsx';
import * as activitiesApi from '../activities.api.js';
import { ActivityTimeline } from './ActivityTimeline.jsx';

vi.mock('../activities.api.js');

const activity = (id, eventType, occurredAt, extra = {}) => ({
  _id: id,
  eventType,
  occurredAt,
  page: '/pricing.html',
  metadata: {},
  ...extra,
});

const firstPage = [
  activity('a1', 'contact_form_submission', '2026-12-05T10:30:00', {
    page: '/contact.html',
    metadata: {
      name: 'Priya Shah',
      email: 'priya@mine.example',
      message: 'Need pricing for 3 stores',
    },
  }),
  activity('a2', 'pricing_page_visit', '2026-12-05T10:20:00'),
  activity('a3', 'brochure_download', '2026-12-03T09:00:00', {
    metadata: { file: 'brochure.pdf' },
  }),
];
const secondPage = [activity('a4', 'page_view', '2026-12-01T08:00:00', { page: '/about.html' })];

const timeline = () => within(screen.getByRole('list', { name: 'Activity by day' }));

const renderTimeline = () =>
  renderWithAuth(<ActivityTimeline companyId="c1" />, { auth: { user: makeUser('sales_rep') } });

beforeEach(() => {
  activitiesApi.listActivities.mockImplementation(async ({ page, eventType }) => {
    if (eventType) return { items: [], meta: { page: 1, limit: 20, total: 0, totalPages: 0 } };
    return page === 1
      ? { items: firstPage, meta: { page: 1, limit: 20, total: 4, totalPages: 2 } }
      : { items: secondPage, meta: { page: 2, limit: 20, total: 4, totalPages: 2 } };
  });
});

describe('ActivityTimeline', () => {
  it('groups events by day with labels, points and enquiry details', async () => {
    renderTimeline();
    const days = await screen.findAllByRole('heading', { level: 3 });
    expect(days.map((d) => d.textContent)).toEqual(['Sat, 5 Dec 2026', 'Thu, 3 Dec 2026']);
    expect(activitiesApi.listActivities).toHaveBeenCalledWith(
      expect.objectContaining({ companyId: 'c1', page: 1, limit: 20 }),
    );

    const enquiry = timeline().getByText('Enquiry form submitted').closest('li');
    expect(enquiry).toHaveTextContent('+30 pts');
    expect(within(enquiry).getByRole('link', { name: 'priya@mine.example' })).toHaveAttribute(
      'href',
      'mailto:priya@mine.example',
    );
    expect(enquiry).toHaveTextContent('Need pricing for 3 stores');
    expect(screen.getByText('brochure.pdf')).toBeInTheDocument();
    expect(screen.getByText('Showing 3 of 4')).toBeInTheDocument();
  });

  it('loads older events on "Load more" and hides the button at the end', async () => {
    renderTimeline();
    await userEvent.click(await screen.findByRole('button', { name: 'Load more' }));
    await waitFor(() => expect(timeline().getByText('Page view')).toBeInTheDocument());
    expect(screen.getByText('Showing 4 of 4')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Load more' })).not.toBeInTheDocument();
    // Page views are not scored (Q-08).
    expect(timeline().getByText('Page view').closest('li')).not.toHaveTextContent('pts');
  });

  it('filters by event type and says when nothing matches', async () => {
    renderTimeline();
    await screen.findByRole('list', { name: 'Activity by day' });
    await userEvent.selectOptions(screen.getByLabelText('Event type'), 'repeat_visit');
    await waitFor(() =>
      expect(activitiesApi.listActivities).toHaveBeenLastCalledWith(
        expect.objectContaining({ eventType: 'repeat_visit', page: 1 }),
      ),
    );
    expect(await screen.findByText('No returned for a new visit events')).toBeInTheDocument();
  });

  it('shows an empty state for a company with no activity', async () => {
    activitiesApi.listActivities.mockResolvedValue({
      items: [],
      meta: { page: 1, limit: 20, total: 0, totalPages: 0 },
    });
    renderTimeline();
    expect(await screen.findByText('No website activity yet')).toBeInTheDocument();
  });
});
