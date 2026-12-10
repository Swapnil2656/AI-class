import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { useToast } from '../../../hooks/useToast.js';
import { useMarkAllRead, useNotifications } from '../notifications.hooks.js';
import { useOpenNotification } from '../useOpenNotification.js';
import { NotificationItem } from './NotificationItem.jsx';

const LATEST = { limit: 5 };

/** Top-bar bell: unread badge and a dropdown of the latest five (architecture §3.7). */
export function NotificationBell() {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const query = useNotifications(LATEST);
  const markAllRead = useMarkAllRead();
  const toast = useToast();
  const openNotification = useOpenNotification();
  const unread = query.data?.meta.unreadCount ?? 0;
  const items = query.data?.items ?? [];

  useEffect(() => {
    if (!open) return undefined;
    const close = (event) => {
      if (
        event.type === 'keydown' ? event.key === 'Escape' : !ref.current?.contains(event.target)
      ) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', close);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-haspopup="true"
        aria-expanded={open}
        aria-label={unread ? `Notifications, ${unread} unread` : 'Notifications'}
        className="relative rounded p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-700"
      >
        <span aria-hidden="true">🔔</span>
        {unread > 0 && (
          <span
            aria-hidden="true"
            className="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] leading-none font-semibold text-white"
          >
            {unread > 99 ? '99+' : unread}
          </span>
        )}
      </button>
      {open && (
        <div className="fixed inset-x-2 top-14 z-30 rounded-md bg-white shadow-lg ring-1 ring-slate-200 sm:absolute sm:inset-x-auto sm:top-auto sm:right-0 sm:mt-2 sm:w-96">
          <div className="flex items-center justify-between border-b border-slate-100 px-4 py-2">
            <h2 className="text-sm font-semibold text-slate-900">Notifications</h2>
            {unread > 0 && (
              <button
                type="button"
                onClick={() =>
                  markAllRead.mutate(undefined, { onError: (e) => toast.error(e.message) })
                }
                className="text-xs font-medium text-indigo-700 hover:underline"
              >
                Mark all read
              </button>
            )}
          </div>
          {query.isError ? (
            <p role="alert" className="px-4 py-6 text-center text-sm text-red-700">
              Notifications could not be loaded. {query.error.message}
            </p>
          ) : items.length === 0 ? (
            <p className="px-4 py-6 text-center text-sm text-slate-500">
              {query.isPending ? 'Loading…' : 'No notifications yet'}
            </p>
          ) : (
            <ul className="max-h-96 divide-y divide-slate-100 overflow-y-auto">
              {items.map((notification) => (
                <li key={notification._id}>
                  <NotificationItem
                    compact
                    notification={notification}
                    onOpen={(n) => {
                      setOpen(false);
                      openNotification(n);
                    }}
                  />
                </li>
              ))}
            </ul>
          )}
          <Link
            to="/notifications"
            onClick={() => setOpen(false)}
            className="block border-t border-slate-100 px-4 py-2 text-center text-sm font-medium text-indigo-700 hover:bg-slate-50"
          >
            View all
          </Link>
        </div>
      )}
    </div>
  );
}
