import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { HighIntentAccounts } from './HighIntentAccounts.jsx';
import { IntentSummary } from './IntentSummary.jsx';

const row = (count, weight) => ({ count, weight, points: count * weight });

describe('IntentSummary', () => {
  it('reads the score, level and raw points, and notes the cap', async () => {
    const onShowBreakdown = vi.fn();
    render(
      <IntentSummary
        company={{
          intentScore: 100,
          intentLevel: 'High',
          lastActivityAt: '2026-12-10T09:00:00.000Z',
          intentBreakdown: {
            contact_form_submission: row(1, 30),
            pricing_page_visit: row(3, 20),
            brochure_download: row(1, 15),
          },
        }}
        onShowBreakdown={onShowBreakdown}
      />,
    );

    expect(screen.getByRole('img', { name: 'Intent score 100 out of 100, High' })).toBeVisible();
    expect(screen.getByRole('heading', { name: 'Ready for a sales conversation' })).toBeVisible();
    expect(screen.getByText(/Signals add up to 105 points, capped at 100\./)).toBeVisible();
    expect(screen.getByText('Scored events').nextElementSibling).toHaveTextContent('5');

    await userEvent.click(screen.getByRole('button', { name: 'See every point' }));
    expect(onShowBreakdown).toHaveBeenCalledOnce();
  });

  it('explains an unscored company and offers no breakdown link', () => {
    render(
      <IntentSummary company={{ intentScore: 0, intentLevel: 'Low' }} onShowBreakdown={vi.fn()} />,
    );
    expect(screen.getByText(/No scored website activity yet/)).toBeVisible();
    expect(screen.queryByRole('button', { name: 'See every point' })).not.toBeInTheDocument();
  });
});

describe('HighIntentAccounts', () => {
  it('ranks the companies and links each to its details', () => {
    render(
      <MemoryRouter>
        <HighIntentAccounts
          companies={[
            { _id: 'c1', name: 'Blue Lotus Jewels', industry: 'Jewellery', intentScore: 100 },
            { _id: 'c2', name: 'Aurum Craft', industry: 'Jewellery', intentScore: 85 },
          ]}
        />
      </MemoryRouter>,
    );
    const card = screen.getByRole('region', { name: 'High-intent companies' });
    const rows = within(card).getAllByRole('row').slice(1);
    expect(rows).toHaveLength(2);
    expect(rows[0]).toHaveTextContent(/^1Blue Lotus JewelsJewellery100.*High$/);
    expect(rows[1]).toHaveTextContent(/^2Aurum CraftJewellery85.*High$/);
    expect(within(card).getByRole('link', { name: 'Aurum Craft' })).toHaveAttribute(
      'href',
      '/companies/c2',
    );
    expect(within(card).getByRole('link', { name: 'View all' })).toHaveAttribute(
      'href',
      '/companies?intentLevel=High',
    );
  });
});
