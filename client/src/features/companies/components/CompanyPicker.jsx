import { useId, useRef, useState } from 'react';
import { Button } from '../../../components/ui/Button.jsx';
import { Input } from '../../../components/ui/Input.jsx';
import { useDebounce } from '../../../hooks/useDebounce.js';
import { cn } from '../../../utils/cn.js';
import { useCompanies } from '../companies.hooks.js';

const RESULT_LIMIT = 8;

/**
 * Search-as-you-type company select (WAI-ARIA combobox). `value` is `{ _id, name }` or null;
 * the server's prefix search (decisions.md Q-07) finds companies the user can see.
 */
export function CompanyPicker({
  id,
  value,
  onChange,
  invalid,
  placeholder = 'Type a company name…',
  'aria-describedby': describedBy,
}) {
  const listId = useId();
  const inputRef = useRef(null);
  const [text, setText] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const search = useDebounce(text.trim(), 300);

  const results = useCompanies(
    { search: search || undefined, limit: RESULT_LIMIT, sort: 'name' },
    { enabled: open && !value },
  );
  const options = results.data?.items ?? [];

  const choose = (company) => {
    onChange({ _id: company._id, name: company.name });
    setOpen(false);
    setText('');
  };

  const change = () => {
    onChange(null);
    setOpen(true);
    // Focus after the input renders in place of the chosen name.
    setTimeout(() => inputRef.current?.focus());
  };

  if (value) {
    return (
      <div
        id={id}
        aria-describedby={describedBy}
        className="flex items-center justify-between gap-2 rounded-md px-3 py-1.5 text-sm ring-1 ring-slate-300 ring-inset"
      >
        <span className="truncate font-medium text-slate-900">{value.name}</span>
        <Button
          variant="ghost"
          size="sm"
          onClick={change}
          aria-label={`Change company (${value.name})`}
        >
          Change
        </Button>
      </div>
    );
  }

  const onKeyDown = (event) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setOpen(true);
      setActive((index) => Math.min(index + 1, options.length - 1));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActive((index) => Math.max(index - 1, 0));
    } else if (event.key === 'Enter' && open && options[active]) {
      event.preventDefault();
      choose(options[active]);
    } else if (event.key === 'Escape') {
      setOpen(false);
    }
  };

  const showList = open && !results.isPending;

  return (
    <div className="relative">
      <Input
        ref={inputRef}
        id={id}
        role="combobox"
        aria-expanded={showList}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={showList && options[active] ? `${listId}-${active}` : undefined}
        aria-describedby={describedBy}
        invalid={invalid}
        autoComplete="off"
        placeholder={placeholder}
        value={text}
        onChange={(event) => {
          setText(event.target.value);
          setActive(0);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={onKeyDown}
      />
      {showList && (
        <ul
          id={listId}
          role="listbox"
          className="absolute z-10 mt-1 max-h-60 w-full overflow-auto rounded-md bg-white py-1 text-sm shadow-lg ring-1 ring-slate-200"
        >
          {results.isError ? (
            <li role="alert" className="px-3 py-2 text-red-700">
              Companies could not be loaded. {results.error.message}
            </li>
          ) : options.length === 0 ? (
            <li className="px-3 py-2 text-slate-500">No companies found</li>
          ) : (
            options.map((company, index) => (
              <li
                key={company._id}
                id={`${listId}-${index}`}
                role="option"
                aria-selected={index === active}
                // mousedown, not click: it fires before the input's blur closes the list.
                onMouseDown={(event) => {
                  event.preventDefault();
                  choose(company);
                }}
                onMouseEnter={() => setActive(index)}
                className={cn(
                  'cursor-pointer px-3 py-2',
                  index === active ? 'bg-indigo-50 text-indigo-900' : 'text-slate-700',
                )}
              >
                <span className="font-medium">{company.name}</span>
                <span className="ml-2 text-xs text-slate-500">{company.domain}</span>
              </li>
            ))
          )}
        </ul>
      )}
    </div>
  );
}
