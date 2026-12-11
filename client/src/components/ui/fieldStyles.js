import { cn } from '../../utils/cn.js';

/** Shared look for Input, Select and Textarea, with a red ring when invalid. */
export const fieldClass = (invalid, className) =>
  cn(
    'block w-full rounded-md border-0 bg-white px-3 py-2 text-sm text-slate-900 shadow-xs ring-1 ring-inset',
    'placeholder:text-slate-400 focus:ring-2 focus:ring-inset focus:outline-none',
    'disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500',
    invalid ? 'ring-red-400 focus:ring-red-500' : 'ring-slate-300 focus:ring-indigo-600',
    className,
  );
