import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { IntentBreakdown } from './IntentBreakdown.jsx';

const row = (count, weight) => ({ count, weight, points: count * weight });

describe('IntentBreakdown', () => {
  it('explains every point of the Spec example (80, High)', () => {
    render(
      <IntentBreakdown
        score={80}
        level="High"
        breakdown={{
          homepage_visit: row(1, 5),
          product_page_visit: row(1, 10),
          pricing_page_visit: row(1, 20),
          brochure_download: row(1, 15),
          contact_form_submission: row(1, 30),
        }}
      />,
    );
    const table = screen.getByRole('table', { name: 'How the intent score is made up' });
    const rows = within(table).getAllByRole('row');
    // Header, five events (largest first), total.
    expect(rows).toHaveLength(7);
    expect(rows[1]).toHaveTextContent('Enquiry form submitted130+30');
    expect(rows[5]).toHaveTextContent('Homepage visit15+5');
    expect(rows[6]).toHaveTextContent('Total80');
    expect(screen.queryByText(/capped/)).not.toBeInTheDocument();
  });

  it('says when the total is capped at 100', () => {
    render(
      <IntentBreakdown
        score={100}
        level="High"
        breakdown={{ pricing_page_visit: row(4, 20), contact_form_submission: row(2, 30) }}
      />,
    );
    expect(screen.getByText(/total of 140 points is capped at 100/)).toBeInTheDocument();
    expect(within(screen.getByRole('table')).getAllByRole('row').at(-1)).toHaveTextContent(
      'Total140',
    );
  });

  it('shows an empty state without scored activity', () => {
    render(<IntentBreakdown score={0} level="Low" breakdown={{}} />);
    expect(screen.getByText('No scored activity yet')).toBeInTheDocument();
    expect(screen.queryByRole('table')).not.toBeInTheDocument();
  });
});
