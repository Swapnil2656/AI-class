import { useId, useRef } from 'react';
import { cn } from '../../utils/cn.js';

/**
 * tabs: [{ id, label, content }]. Controlled by `active` / `onChange`.
 * Arrow keys, Home and End move between tabs (WAI-ARIA tabs pattern).
 */
export function Tabs({ tabs, active, onChange, label }) {
  const baseId = useId();
  const listRef = useRef(null);
  const current = tabs.find((tab) => tab.id === active) ?? tabs[0];

  const focusTab = (index) => {
    const next = tabs[(index + tabs.length) % tabs.length];
    onChange(next.id);
    listRef.current?.querySelector(`[data-tab="${next.id}"]`)?.focus();
  };

  const onKeyDown = (event) => {
    const index = tabs.findIndex((tab) => tab.id === current.id);
    const moves = { ArrowRight: index + 1, ArrowLeft: index - 1, Home: 0, End: tabs.length - 1 };
    if (event.key in moves) {
      event.preventDefault();
      focusTab(moves[event.key]);
    }
  };

  return (
    <div>
      <div
        ref={listRef}
        role="tablist"
        aria-label={label}
        onKeyDown={onKeyDown}
        className="flex gap-1 overflow-x-auto border-b border-slate-200"
      >
        {tabs.map((tab) => {
          const selected = tab.id === current.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              data-tab={tab.id}
              id={`${baseId}-tab-${tab.id}`}
              aria-selected={selected}
              aria-controls={`${baseId}-panel-${tab.id}`}
              tabIndex={selected ? 0 : -1}
              onClick={() => onChange(tab.id)}
              className={cn(
                '-mb-px min-h-11 border-b-2 px-3.5 py-2.5 text-sm font-medium whitespace-nowrap',
                selected
                  ? 'border-brand-600 font-semibold text-slate-900'
                  : 'border-transparent text-slate-500 hover:text-slate-800',
              )}
            >
              {tab.label}
            </button>
          );
        })}
      </div>
      <div
        role="tabpanel"
        id={`${baseId}-panel-${current.id}`}
        aria-labelledby={`${baseId}-tab-${current.id}`}
        tabIndex={0}
        className="pt-4"
      >
        {current.content}
      </div>
    </div>
  );
}
