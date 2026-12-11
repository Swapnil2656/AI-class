import { useState } from 'react';
import { fieldClass } from './fieldStyles.js';

/** Password field with a Show/Hide button. Takes the same props as Input (ref included). */
export function PasswordInput({ invalid = false, className, id, ...props }) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="relative">
      <input
        id={id}
        type={visible ? 'text' : 'password'}
        aria-invalid={invalid || undefined}
        className={fieldClass(invalid, `pr-16 ${className ?? ''}`)}
        {...props}
      />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? 'Hide password' : 'Show password'}
        aria-controls={id}
        className="absolute inset-y-1 right-1 rounded-md px-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-brand-600"
      >
        {visible ? 'Hide' : 'Show'}
      </button>
    </div>
  );
}
