import { cn } from '../../utils/cn.js';
import { EmptyState } from '../ui/EmptyState.jsx';
import { ErrorState } from '../ui/ErrorState.jsx';
import { SortHeader } from './SortHeader.jsx';
import { sortDirection } from './sorting.js';

const SKELETON_ROWS = 5;

/**
 * columns: [{ key, header, render?(row), sortField?, className? }]
 * Shows a skeleton while loading, ErrorState on error, EmptyState when there are no rows.
 * Scrolls horizontally on narrow screens instead of breaking the layout.
 */
export function DataTable({
  columns,
  rows = [],
  rowKey = (row) => row._id,
  isLoading = false,
  error,
  onRetry,
  emptyTitle = 'Nothing here yet',
  emptyMessage,
  emptyAction,
  onRowClick,
  sort,
  onSortChange,
  caption,
}) {
  let body;
  if (error) {
    body = (
      <FullWidthRow span={columns.length}>
        <ErrorState message={error.message} onRetry={onRetry} />
      </FullWidthRow>
    );
  } else if (isLoading) {
    body = Array.from({ length: SKELETON_ROWS }, (_, i) => (
      <tr key={i} data-testid="skeleton-row">
        {columns.map((column) => (
          <td key={column.key} className="px-4 py-3">
            <div className="h-4 w-3/4 animate-pulse rounded bg-slate-200" />
          </td>
        ))}
      </tr>
    ));
  } else if (rows.length === 0) {
    body = (
      <FullWidthRow span={columns.length}>
        <EmptyState title={emptyTitle} message={emptyMessage} action={emptyAction} />
      </FullWidthRow>
    );
  } else {
    body = rows.map((row) => (
      <tr
        key={rowKey(row)}
        onClick={onRowClick ? () => onRowClick(row) : undefined}
        className={cn(
          'border-t border-slate-100 transition-colors hover:bg-slate-50/60',
          onRowClick && 'cursor-pointer',
        )}
      >
        {columns.map((column) => (
          <td key={column.key} className={cn('px-4 py-3 text-sm text-slate-700', column.className)}>
            {column.render ? column.render(row) : row[column.key]}
          </td>
        ))}
      </tr>
    ));
  }

  return (
    <div className="overflow-x-auto rounded-xl bg-white ring-1 ring-slate-200">
      <table className="min-w-full" aria-busy={isLoading || undefined}>
        {caption && <caption className="sr-only">{caption}</caption>}
        <thead className="bg-slate-50/70">
          <tr>
            {columns.map((column) => (
              <th
                key={column.key}
                scope="col"
                aria-sort={column.sortField ? sortDirection(column.sortField, sort) : undefined}
                className={cn(
                  'px-4 py-3 text-left text-[11px] font-semibold tracking-wider whitespace-nowrap text-slate-500 uppercase',
                  column.className,
                )}
              >
                {column.sortField && onSortChange ? (
                  <SortHeader
                    label={column.header}
                    field={column.sortField}
                    sort={sort}
                    onSortChange={onSortChange}
                  />
                ) : (
                  column.header
                )}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{body}</tbody>
      </table>
    </div>
  );
}

function FullWidthRow({ span, children }) {
  return (
    <tr>
      <td colSpan={span}>{children}</td>
    </tr>
  );
}
