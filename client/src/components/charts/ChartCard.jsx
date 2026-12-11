import { useId, useState } from 'react';
import { EmptyState } from '../ui/EmptyState.jsx';
import { Spinner } from '../ui/Spinner.jsx';

/**
 * Frame shared by every chart: title, loading and empty states, and a "Table" view with the
 * same numbers (for screen readers, and for anyone who cannot tell the colours apart).
 * `table` = { columns: [{ key, label, format? }], rows }.
 */
export function ChartCard({
  title,
  description,
  loading = false,
  empty = false,
  emptyMessage = 'Nothing to show yet.',
  table,
  actions,
  className = '',
  children,
}) {
  const [showTable, setShowTable] = useState(false);
  const headingId = useId();
  const canToggle = !loading && !empty && table;

  let body;
  if (loading) {
    body = (
      <div className="flex h-60 items-center justify-center text-slate-400">
        <Spinner label={`Loading ${title}`} />
      </div>
    );
  } else if (empty) {
    body = <EmptyState title="No data yet" message={emptyMessage} />;
  } else if (showTable) {
    body = <DataTableView title={title} table={table} />;
  } else {
    body = children;
  }

  return (
    <section
      aria-labelledby={headingId}
      className={`flex min-w-0 flex-col rounded-xl bg-white p-5 ring-1 ring-slate-200 ${className}`}
    >
      <div className="mb-3 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 id={headingId} className="text-base font-semibold text-slate-900">
            {title}
          </h2>
          {description && <p className="mt-0.5 text-sm text-slate-500">{description}</p>}
        </div>
        {actions}
        {canToggle && (
          <button
            type="button"
            aria-pressed={showTable}
            onClick={() => setShowTable((v) => !v)}
            className="shrink-0 rounded-md px-2 py-1 text-xs font-medium text-brand-600 ring-1 ring-slate-200 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-brand-600"
          >
            {showTable ? 'Chart' : 'Table'}
            <span className="sr-only"> view of {title}</span>
          </button>
        )}
      </div>
      {body}
    </section>
  );
}

function DataTableView({ title, table }) {
  const [first, ...rest] = table.columns;
  return (
    <div className="max-h-72 overflow-auto">
      <table className="w-full text-left text-sm">
        <caption className="sr-only">{title}</caption>
        <thead className="sticky top-0 bg-white text-xs text-slate-500">
          <tr>
            {table.columns.map((c, i) => (
              <th key={c.key} scope="col" className={`py-1.5 font-medium ${i ? 'text-right' : ''}`}>
                {c.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 text-slate-700">
          {table.rows.map((row, r) => (
            <tr key={row._id ?? row[first.key] ?? r}>
              <th scope="row" className="py-1.5 pr-3 font-normal">
                {first.format ? first.format(row[first.key]) : row[first.key]}
              </th>
              {rest.map((c) => (
                <td key={c.key} className="py-1.5 text-right tabular-nums">
                  {c.format ? c.format(row[c.key]) : row[c.key]}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
