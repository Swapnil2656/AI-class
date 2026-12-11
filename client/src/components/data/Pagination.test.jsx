import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { pageItems } from './pageItems.js';
import { Pagination } from './Pagination.jsx';

describe('Pagination', () => {
  it('shows the visible range and calls onPageChange', async () => {
    const onPageChange = vi.fn();
    render(
      <Pagination page={2} limit={20} total={134} totalPages={7} onPageChange={onPageChange} />,
    );
    expect(screen.getByRole('navigation', { name: 'Pagination' })).toHaveTextContent(
      'Showing 21–40 of 134',
    );

    await userEvent.click(screen.getByRole('button', { name: 'Next ›' }));
    expect(onPageChange).toHaveBeenLastCalledWith(3);
    await userEvent.click(screen.getByRole('button', { name: '‹ Prev' }));
    expect(onPageChange).toHaveBeenLastCalledWith(1);
    await userEvent.click(screen.getByRole('button', { name: '7' }));
    expect(onPageChange).toHaveBeenLastCalledWith(7);
    expect(screen.getByRole('button', { name: '2' })).toHaveAttribute('aria-current', 'page');
  });

  it('disables Prev on the first page and Next on the last', () => {
    render(<Pagination page={1} limit={20} total={15} totalPages={1} onPageChange={() => {}} />);
    expect(screen.getByRole('button', { name: '‹ Prev' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Next ›' })).toBeDisabled();
  });

  it('renders nothing for an empty list', () => {
    const { container } = render(
      <Pagination page={1} limit={20} total={0} totalPages={0} onPageChange={() => {}} />,
    );
    expect(container).toBeEmptyDOMElement();
  });

  it('collapses long page ranges with gaps', () => {
    expect(pageItems(5, 12)).toEqual([1, 'gap-4', 4, 5, 6, 'gap-12', 12]);
    expect(pageItems(1, 3)).toEqual([1, 2, 3]);
  });
});
