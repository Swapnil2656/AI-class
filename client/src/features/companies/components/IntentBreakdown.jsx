import { EmptyState } from '../../../components/ui/EmptyState.jsx';
import { eventLabel } from '../../../constants/activities.js';
import { IntentBadge } from './IntentBadge.jsx';

const MAX_SCORE = 100;

/**
 * Company Details → Intent breakdown: explains every point of the score. The numbers come from
 * the server (Company.intentBreakdown); no scoring happens here (architecture §3.3, SCORE-10).
 */
export function IntentBreakdown({ score = 0, level = 'Low', breakdown = {} }) {
  // Rows of the current shape only ({ count, weight, points }), largest contribution first.
  const rows = Object.entries(breakdown ?? {})
    .filter(([, row]) => row && typeof row.points === 'number')
    .sort(([, a], [, b]) => b.points - a.points);
  const raw = rows.reduce((sum, [, row]) => sum + row.points, 0);
  const widest = Math.max(...rows.map(([, row]) => row.points), 1);

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <p className="text-3xl font-semibold text-slate-900 tabular-nums">{score}</p>
        <div>
          <IntentBadge score={score} level={level} />
          <p className="mt-1 text-xs text-slate-500">
            Intent score out of {MAX_SCORE} · Low 0–39 · Medium 40–69 · High 70–100
          </p>
        </div>
      </div>

      {rows.length === 0 ? (
        <EmptyState
          title="No scored activity yet"
          message="Website visits, brochure downloads and enquiries add points here as soon as they happen."
        />
      ) : (
        <>
          <div className="overflow-x-auto rounded-lg ring-1 ring-slate-200">
            <table className="min-w-full text-xs sm:text-sm">
              <caption className="sr-only">How the intent score is made up</caption>
              <thead className="bg-slate-50 text-left text-xs font-medium text-slate-500">
                <tr>
                  <th scope="col" className="px-2 py-2 sm:px-4">
                    Event
                  </th>
                  <th scope="col" className="px-2 py-2 sm:px-4 text-right">
                    Sessions
                  </th>
                  <th scope="col" className="px-2 py-2 sm:px-4 text-right">
                    Points each
                  </th>
                  <th scope="col" className="px-2 py-2 sm:px-4 text-right">
                    Subtotal
                  </th>
                  <th scope="col" className="hidden w-1/3 px-2 py-2 sm:px-4 sm:table-cell">
                    <span className="sr-only">Share of points</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map(([type, row]) => (
                  <tr key={type}>
                    <th
                      scope="row"
                      className="px-2 py-2 sm:px-4 text-left font-normal text-slate-700"
                    >
                      {eventLabel(type)}
                    </th>
                    <td className="px-2 py-2 sm:px-4 text-right tabular-nums">{row.count}</td>
                    <td className="px-2 py-2 sm:px-4 text-right text-slate-500 tabular-nums">
                      {row.weight ?? '—'}
                    </td>
                    <td className="px-2 py-2 sm:px-4 text-right font-medium text-slate-900 tabular-nums">
                      +{row.points}
                    </td>
                    <td className="hidden px-2 py-2 sm:px-4 sm:table-cell" aria-hidden="true">
                      <div className="h-2 rounded-full bg-slate-100">
                        <div
                          className="h-2 rounded-full bg-indigo-500"
                          style={{ width: `${(row.points / widest) * 100}%` }}
                        />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="border-t border-slate-200 bg-slate-50">
                <tr>
                  <th scope="row" colSpan={3} className="px-2 py-2 sm:px-4 text-left font-medium">
                    Total
                  </th>
                  <td className="px-2 py-2 sm:px-4 text-right font-semibold text-slate-900 tabular-nums">
                    {raw}
                  </td>
                  <td className="hidden sm:table-cell" />
                </tr>
              </tfoot>
            </table>
          </div>
          <p className="text-xs text-slate-500">
            Each event type counts once per visit (session), so refreshing a page adds nothing.
            {raw > MAX_SCORE &&
              ` The total of ${raw} points is capped at ${MAX_SCORE}, so the score shows ${MAX_SCORE}.`}
          </p>
        </>
      )}
    </div>
  );
}
