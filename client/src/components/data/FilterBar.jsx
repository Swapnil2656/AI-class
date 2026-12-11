import { Button } from '../ui/Button.jsx';
import { Select } from '../ui/Select.jsx';

/** filters: [{ name, label, options: [{ value, label }] }]; values keyed by name. */
export function FilterBar({ filters, values, onChange, onReset, className = 'mb-4' }) {
  const active = filters.some((filter) => values[filter.name]);
  return (
    <div className={`flex flex-wrap items-end gap-3 ${className}`}>
      {filters.map((filter) => (
        <label
          key={filter.name}
          className="flex w-full flex-col gap-1 text-xs font-medium text-slate-600 sm:w-44"
        >
          {filter.label}
          <Select
            value={values[filter.name] ?? ''}
            onChange={(event) => onChange(filter.name, event.target.value)}
            options={filter.options}
            placeholder="All"
          />
        </label>
      ))}
      {onReset && active && (
        <Button variant="ghost" size="sm" onClick={onReset}>
          Clear filters
        </Button>
      )}
    </div>
  );
}
