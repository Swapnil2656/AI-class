import { cn } from '../../utils/cn.js';

export function Spinner({ className, label = 'Loading' }) {
  return (
    <span role="status" aria-label={label} className="inline-flex">
      <span
        className={cn(
          'size-5 animate-spin rounded-full border-2 border-current border-t-transparent',
          className,
        )}
      />
    </span>
  );
}

export function FullPageSpinner({ label = 'Loading…' }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-3 text-slate-500">
      <Spinner className="size-8 text-indigo-600" label={label} />
      <p className="text-sm">{label}</p>
    </div>
  );
}
