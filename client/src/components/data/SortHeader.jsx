import { sortDirection } from './sorting.js';

/** Column header that toggles `field` ascending ↔ `-field` descending. */
export function SortHeader({ label, field, sort, onSortChange }) {
  const direction = sortDirection(field, sort) ?? 'none';
  const next = direction === 'ascending' ? `-${field}` : field;
  const arrow = direction === 'ascending' ? '↑' : direction === 'descending' ? '↓' : '↕';

  return (
    <button
      type="button"
      onClick={() => onSortChange(next)}
      className="inline-flex items-center gap-1 font-semibold hover:text-slate-900"
      aria-label={`Sort by ${label}`}
    >
      {label}
      <span
        aria-hidden="true"
        className={direction === 'none' ? 'text-slate-300' : 'text-indigo-600'}
      >
        {arrow}
      </span>
    </button>
  );
}
