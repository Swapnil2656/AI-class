import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { DataTable } from './DataTable.jsx';

const columns = [
  { key: 'name', header: 'Name', sortField: 'name' },
  { key: 'city', header: 'City', render: (row) => row.city.toUpperCase() },
];
const rows = [
  { _id: '1', name: 'Apex Jewels', city: 'Mumbai' },
  { _id: '2', name: 'Blue Lotus Works', city: 'Pune' },
];

describe('DataTable', () => {
  it('shows skeleton rows while loading', () => {
    render(<DataTable columns={columns} isLoading />);
    expect(screen.getAllByTestId('skeleton-row')).toHaveLength(5);
    expect(screen.getByRole('table')).toHaveAttribute('aria-busy', 'true');
  });

  it('shows the empty state when there are no rows', () => {
    render(<DataTable columns={columns} rows={[]} emptyTitle="No companies yet" />);
    expect(screen.getByText('No companies yet')).toBeInTheDocument();
  });

  it('shows the error with a retry button', async () => {
    const onRetry = vi.fn();
    render(
      <DataTable columns={columns} error={new Error('Server unavailable')} onRetry={onRetry} />,
    );
    expect(screen.getByRole('alert')).toHaveTextContent('Server unavailable');
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(onRetry).toHaveBeenCalledOnce();
  });

  it('renders rows with custom cells and handles row clicks', async () => {
    const onRowClick = vi.fn();
    render(<DataTable columns={columns} rows={rows} onRowClick={onRowClick} />);
    expect(screen.getByText('MUMBAI')).toBeInTheDocument();
    await userEvent.click(screen.getByText('Blue Lotus Works'));
    expect(onRowClick).toHaveBeenCalledWith(rows[1]);
  });

  it('toggles sorting from a sortable header', async () => {
    const onSortChange = vi.fn();
    const { rerender } = render(
      <DataTable columns={columns} rows={rows} sort="" onSortChange={onSortChange} />,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Sort by Name' }));
    expect(onSortChange).toHaveBeenLastCalledWith('name');

    rerender(<DataTable columns={columns} rows={rows} sort="name" onSortChange={onSortChange} />);
    expect(screen.getByRole('columnheader', { name: /name/i })).toHaveAttribute(
      'aria-sort',
      'ascending',
    );
    await userEvent.click(screen.getByRole('button', { name: 'Sort by Name' }));
    expect(onSortChange).toHaveBeenLastCalledWith('-name');
  });
});
