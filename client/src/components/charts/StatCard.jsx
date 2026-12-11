/** One KPI: a label, the number and an optional note. Shows a placeholder while loading. */
export function StatCard({ label, value, note, loading = false }) {
  return (
    <div className="rounded-xl bg-white p-4 ring-1 ring-slate-200">
      <dt className="text-xs font-medium text-slate-500">{label}</dt>
      {loading ? (
        <dd aria-hidden="true" className="mt-2 h-8 w-20 animate-pulse rounded bg-slate-100" />
      ) : (
        <>
          <dd className="mt-1.5 font-display text-[26px] leading-tight font-semibold text-slate-900 tabular-nums">
            {value}
          </dd>
          {note && <dd className="mt-0.5 text-xs text-slate-500">{note}</dd>}
        </>
      )}
    </div>
  );
}
