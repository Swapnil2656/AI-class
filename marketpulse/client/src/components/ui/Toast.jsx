import { cn } from '../../utils/cn.js';

const ICONS = { error: '⚠', success: '✓', info: '🔔' };

export function ToastViewport({ toasts, onDismiss }) {
  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 bottom-0 z-[60] flex flex-col items-center gap-2 p-4 sm:items-end"
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          role={toast.type === 'error' ? 'alert' : 'status'}
          className={cn(
            'pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-lg px-4 py-3 text-sm shadow-lg ring-1',
            toast.type === 'error'
              ? 'bg-red-50 text-red-800 ring-red-200'
              : 'bg-white text-slate-800 ring-slate-200',
          )}
        >
          <span aria-hidden="true">{ICONS[toast.type] ?? '✓'}</span>
          <p className="flex-1">{toast.message}</p>
          <button
            type="button"
            onClick={() => onDismiss(toast.id)}
            aria-label="Dismiss"
            className="text-slate-400 hover:text-slate-600"
          >
            ✕
          </button>
        </div>
      ))}
    </div>
  );
}
