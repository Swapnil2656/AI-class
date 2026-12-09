import { Button } from './Button.jsx';

export function ErrorState({
  title = 'Something went wrong',
  message = 'The data could not be loaded.',
  onRetry,
  action,
}) {
  return (
    <div
      role="alert"
      className="flex flex-col items-center justify-center gap-2 px-4 py-12 text-center"
    >
      <div aria-hidden="true" className="mb-1 size-10 rounded-full bg-red-50 ring-1 ring-red-200" />
      <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
      {message && <p className="max-w-sm text-sm text-slate-500">{message}</p>}
      {onRetry && (
        <Button variant="secondary" size="sm" onClick={onRetry} className="mt-2">
          Try again
        </Button>
      )}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}
