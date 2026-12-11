import { Pagination } from '../../components/data/Pagination.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { EmptyState } from '../../components/ui/EmptyState.jsx';
import { ErrorState } from '../../components/ui/ErrorState.jsx';
import { PageHeader } from '../../components/ui/PageHeader.jsx';
import { Spinner } from '../../components/ui/Spinner.jsx';
import { Tabs } from '../../components/ui/Tabs.jsx';
import { NotificationItem } from '../../features/notifications/components/NotificationItem.jsx';
import {
  useMarkAllRead,
  useNotifications,
} from '../../features/notifications/notifications.hooks.js';
import { useOpenNotification } from '../../features/notifications/useOpenNotification.js';
import { useQueryParams } from '../../hooks/useQueryParams.js';
import { useToast } from '../../hooks/useToast.js';

const VIEWS = [
  { id: 'all', label: 'All' },
  { id: 'unread', label: 'Unread' },
];

/** Notification history (Spec Module 8): newest first; opening one marks it read. */
export default function NotificationsPage() {
  const toast = useToast();
  const [params, setParams] = useQueryParams({ view: 'all' });
  const view = params.view === 'unread' ? 'unread' : 'all';
  const query = useNotifications({
    page: Number(params.page) || 1,
    limit: 20,
    ...(view === 'unread' && { unread: 'true' }),
  });
  const markAllRead = useMarkAllRead();
  const openNotification = useOpenNotification();
  const unread = query.data?.meta.unreadCount ?? 0;

  const markAll = async () => {
    try {
      const { updated } = await markAllRead.mutateAsync();
      toast.success(`${updated} marked as read`);
    } catch (error) {
      toast.error(error.message);
    }
  };

  let list;
  if (query.isPending) {
    list = (
      <div className="flex justify-center py-12">
        <Spinner className="size-6" label="Loading notifications" />
      </div>
    );
  } else if (query.error) {
    list = <ErrorState message={query.error.message} onRetry={query.refetch} />;
  } else if (query.data.items.length === 0) {
    list = (
      <EmptyState
        title={view === 'unread' ? 'You are all caught up' : 'No notifications yet'}
        message="High-intent companies, lead changes, due tasks and campaign targets appear here."
      />
    );
  } else {
    list = (
      <ul className="divide-y divide-slate-100">
        {query.data.items.map((notification) => (
          <li key={notification._id}>
            <NotificationItem notification={notification} onOpen={openNotification} />
          </li>
        ))}
      </ul>
    );
  }

  return (
    <>
      <PageHeader
        title="Notifications"
        description={unread ? `${unread} unread` : 'Everything is read.'}
        actions={
          unread > 0 && (
            <Button variant="secondary" onClick={markAll} isLoading={markAllRead.isPending}>
              Mark all read
            </Button>
          )
        }
      />
      <Tabs
        label="Notification views"
        active={view}
        onChange={(next) => setParams({ view: next })}
        tabs={VIEWS.map((v) => ({
          ...v,
          content:
            v.id === view ? (
              <>
                <div className="overflow-hidden rounded-lg bg-white ring-1 ring-slate-200">
                  {list}
                </div>
                {query.data && (
                  <Pagination {...query.data.meta} onPageChange={(page) => setParams({ page })} />
                )}
              </>
            ) : null,
        }))}
      />
    </>
  );
}
