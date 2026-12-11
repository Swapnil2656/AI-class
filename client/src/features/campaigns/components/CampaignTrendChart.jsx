import { EmptyState } from '../../../components/ui/EmptyState.jsx';

const weekLabel = new Intl.DateTimeFormat('en-IN', {
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
});
const label = (week) => weekLabel.format(new Date(`${week}T00:00:00Z`));

const SERIES = [
  { key: 'enquiries', name: 'Enquiries', color: 'bg-indigo-500' },
  { key: 'conversions', name: 'Converted leads', color: 'bg-emerald-500' },
];

/**
 * Weekly enquiries and converted leads (weeks start on Monday). A visual bar chart plus the same
 * numbers as a table for screen readers.
 */
export function CampaignTrendChart({ trend = [] }) {
  if (trend.length === 0) {
    return (
      <EmptyState
        title="Nothing to chart yet"
        message="Weekly enquiries and conversions appear here once the campaign has started."
      />
    );
  }
  const max = Math.max(1, ...trend.flatMap((w) => [w.enquiries, w.conversions]));

  return (
    <div className="space-y-3">
      <div className="flex gap-4 text-xs text-slate-600" aria-hidden="true">
        {SERIES.map((s) => (
          <span key={s.key} className="inline-flex items-center gap-1.5">
            <span className={`size-2.5 rounded-sm ${s.color}`} />
            {s.name}
          </span>
        ))}
        <span className="text-slate-400">per week</span>
      </div>
      <div className="overflow-x-auto" aria-hidden="true">
        <div className="flex h-40 min-w-fit items-end gap-3 border-b border-slate-200 px-1">
          {trend.map((w) => (
            <div key={w.week} className="flex h-full w-10 shrink-0 flex-col justify-end">
              <div className="flex h-full items-end justify-center gap-1">
                {SERIES.map((s) => (
                  <div
                    key={s.key}
                    title={`${s.name}: ${w[s.key]}`}
                    className={`w-3 rounded-t ${s.color}`}
                    style={{ height: `${(w[s.key] / max) * 100}%`, minHeight: w[s.key] ? 2 : 0 }}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
        <div className="flex min-w-fit gap-3 px-1 pt-1">
          {trend.map((w) => (
            <span key={w.week} className="w-10 shrink-0 text-center text-[10px] text-slate-500">
              {label(w.week)}
            </span>
          ))}
        </div>
      </div>
      <table className="sr-only">
        <caption>Enquiries and converted leads per week</caption>
        <thead>
          <tr>
            <th scope="col">Week starting</th>
            <th scope="col">Enquiries</th>
            <th scope="col">Converted leads</th>
          </tr>
        </thead>
        <tbody>
          {trend.map((w) => (
            <tr key={w.week}>
              <th scope="row">{label(w.week)}</th>
              <td>{w.enquiries}</td>
              <td>{w.conversions}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
