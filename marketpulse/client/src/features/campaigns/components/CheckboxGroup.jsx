import { cn } from '../../../utils/cn.js';

/**
 * A labelled group of checkboxes for a multi-value field. `value` is the array of checked
 * options. Values that are selected but no longer offered (e.g. an industry no company has now)
 * stay listed so they can be unticked.
 */
export function CheckboxGroup({ legend, hint, options, value = [], onChange, emptyText, error }) {
  const all = [
    ...options,
    ...value
      .filter((v) => !options.some((o) => o.value === v))
      .map((v) => ({ value: v, label: v })),
  ];
  const toggle = (option) =>
    onChange(value.includes(option) ? value.filter((v) => v !== option) : [...value, option]);

  return (
    <fieldset className="space-y-1.5">
      <legend className="text-sm font-medium text-slate-700">{legend}</legend>
      {hint && <p className="text-xs text-slate-500">{hint}</p>}
      {all.length === 0 ? (
        <p className="text-sm text-slate-500">{emptyText}</p>
      ) : (
        <div className="flex max-h-36 flex-wrap gap-2 overflow-y-auto py-1">
          {all.map((option) => {
            const checked = value.includes(option.value);
            return (
              <label
                key={option.value}
                className={cn(
                  'inline-flex cursor-pointer items-center gap-1.5 rounded-md px-2.5 py-1.5 text-sm ring-1 ring-inset',
                  checked
                    ? 'bg-indigo-50 text-indigo-800 ring-indigo-300'
                    : 'bg-white text-slate-700 ring-slate-300 hover:bg-slate-50',
                )}
              >
                <input
                  type="checkbox"
                  className="size-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-600"
                  checked={checked}
                  onChange={() => toggle(option.value)}
                />
                {option.label}
              </label>
            );
          })}
        </div>
      )}
      {error && <p className="text-xs text-red-600">{error}</p>}
    </fieldset>
  );
}
