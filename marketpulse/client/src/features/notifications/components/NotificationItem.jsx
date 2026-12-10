import { cn } from '../../../utils/cn.js';
import { formatDateTime } from '../../../utils/formatters.js';

/** One notification as a button: unread ones are bold with a dot. */
export function NotificationItem({ notification, onOpen, compact = false }) {
  const unread = !notification.read;
  return (
    <button
      type="button"
      onClick={() => onOpen(notification)}
      className={cn(
        'flex w-full items-start gap-3 text-left hover:bg-slate-50',
        compact ? 'px-4 py-2.5' : 'px-4 py-3',
        unread && 'bg-indigo-50/40',
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          'mt-1.5 size-2 shrink-0 rounded-full',
          unread ? 'bg-indigo-600' : 'bg-transparent',
        )}
      />
      <span className="min-w-0 flex-1">
        <span
          className={cn(
            'block text-sm',
            unread ? 'font-semibold text-slate-900' : 'font-medium text-slate-700',
          )}
        >
          {unread && <span className="sr-only">Unread: </span>}
          {notification.title}
        </span>
        {notification.message && (
          <span className={cn('block text-sm text-slate-600', compact && 'line-clamp-2')}>
            {notification.message}
          </span>
        )}
        <span className="mt-0.5 block text-xs text-slate-400">
          {formatDateTime(notification.createdAt)}
        </span>
      </span>
    </button>
  );
}
