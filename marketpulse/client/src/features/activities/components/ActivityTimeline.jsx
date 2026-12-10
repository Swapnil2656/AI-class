import { useMemo, useState } from 'react';
import { Button } from '../../../components/ui/Button.jsx';
import { EmptyState } from '../../../components/ui/EmptyState.jsx';
import { ErrorState } from '../../../components/ui/ErrorState.jsx';
import { Select } from '../../../components/ui/Select.jsx';
import { Spinner } from '../../../components/ui/Spinner.jsx';
import { EVENT_TYPES, EVENT_TYPE_VALUES, eventLabel } from '../../../constants/activities.js';
import { formatDayHeading, formatTime } from '../../../utils/formatters.js';
import { useCompanyActivities } from '../activities.hooks.js';

const EVENT_OPTIONS = EVENT_TYPE_VALUES.map((type) => ({ value: type, label: eventLabel(type) }));

const dayKey = (value) => {
  const date = new Date(value);
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
};

/** Consecutive activities (already newest first) grouped by local calendar day. */
function groupByDay(activities) {
  const groups = [];
  for (const activity of activities) {
    const key = dayKey(activity.occurredAt);
    const last = groups.at(-1);
    if (last?.key === key) last.items.push(activity);
    else groups.push({ key, date: activity.occurredAt, items: [activity] });
  }
  return groups;
}

function Details({ activity }) {
  const { metadata = {} } = activity;
  if (activity.eventType === 'contact_form_submission' && metadata.email) {
    return (
      <div className="mt-1 text-sm text-slate-600">
        <p>
          {metadata.name} ·{' '}
          <a href={`mailto:${metadata.email}`} className="text-indigo-700 hover:underline">
            {metadata.email}
          </a>
          {metadata.phone && ` · ${metadata.phone}`}
        </p>
        {metadata.message && (
          <p className="mt-1 line-clamp-3 whitespace-pre-wrap text-slate-500">
            “{metadata.message}”
          </p>
        )}
      </div>
    );
  }
  if (activity.eventType === 'brochure_download' && metadata.file) {
    return <p className="mt-0.5 text-xs text-slate-500">{metadata.file}</p>;
  }
  return null;
}

function TimelineItem({ activity }) {
  const type = EVENT_TYPES[activity.eventType];
  return (
    <li className="relative flex gap-3 pb-4 last:pb-0">
      <span
        aria-hidden="true"
        className={`flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-semibold ${type?.tone ?? 'bg-slate-100 text-slate-600'}`}
      >
        {type?.icon ?? '•'}
      </span>
      <div className="min-w-0 flex-1 pt-1">
        <div className="flex flex-wrap items-baseline justify-between gap-x-3">
          <p className="text-sm font-medium text-slate-900">
            {eventLabel(activity.eventType)}
            {type?.points > 0 && (
              <span className="ml-2 text-xs font-normal text-slate-500">+{type.points} pts</span>
            )}
          </p>
          <time dateTime={activity.occurredAt} className="text-xs text-slate-500 tabular-nums">
            {formatTime(activity.occurredAt)}
          </time>
        </div>
        {activity.page && <p className="truncate text-xs text-slate-500">{activity.page}</p>}
        <Details activity={activity} />
      </div>
    </li>
  );
}

/** Company Details → Activity tab: website events grouped by day, newest first, with "Load more". */
export function ActivityTimeline({ companyId }) {
  const [eventType, setEventType] = useState('');
  const query = useCompanyActivities(companyId, eventType);

  const activities = useMemo(
    () => query.data?.pages.flatMap((page) => page.items) ?? [],
    [query.data],
  );
  const groups = useMemo(() => groupByDay(activities), [activities]);
  const total = query.data?.pages[0]?.meta.total ?? 0;

  let body;
  if (query.isPending) {
    body = (
      <div className="flex justify-center py-12">
        <Spinner className="size-6" label="Loading activity" />
      </div>
    );
  } else if (query.isError) {
    body = (
      <ErrorState
        title="Could not load activity"
        message={query.error.message}
        onRetry={query.refetch}
      />
    );
  } else if (activities.length === 0) {
    body = (
      <EmptyState
        title={
          eventType ? `No ${eventLabel(eventType).toLowerCase()} events` : 'No website activity yet'
        }
        message="Visits, brochure downloads and enquiries from the demo website appear here."
      />
    );
  } else {
    body = (
      <>
        <ol className="space-y-6" aria-label="Activity by day">
          {groups.map((group) => (
            <li key={group.key}>
              <h3 className="mb-3 text-xs font-semibold tracking-wide text-slate-500 uppercase">
                {formatDayHeading(group.date)}
              </h3>
              <ol className="ml-1 border-l border-slate-200 pl-4">
                {group.items.map((activity) => (
                  <TimelineItem key={activity._id} activity={activity} />
                ))}
              </ol>
            </li>
          ))}
        </ol>
        <div className="mt-6 flex flex-col items-center gap-2">
          <p className="text-xs text-slate-500">
            Showing {activities.length} of {total}
          </p>
          {query.hasNextPage && (
            <Button
              variant="secondary"
              size="sm"
              isLoading={query.isFetchingNextPage}
              onClick={() => query.fetchNextPage()}
            >
              Load more
            </Button>
          )}
        </div>
      </>
    );
  }

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div className="w-full sm:w-56">
          <label htmlFor="activity-type" className="mb-1 block text-xs font-medium text-slate-600">
            Event type
          </label>
          <Select
            id="activity-type"
            value={eventType}
            placeholder="All events"
            options={EVENT_OPTIONS}
            onChange={(e) => setEventType(e.target.value)}
          />
        </div>
      </div>
      {body}
    </div>
  );
}
