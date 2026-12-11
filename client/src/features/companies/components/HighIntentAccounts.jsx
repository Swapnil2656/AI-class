import { Link } from 'react-router';
import { ChartCard } from '../../../components/charts/ChartCard.jsx';
import { IntentBar } from './IntentBar.jsx';

/**
 * Dashboard → the High-intent companies, highest score first, each linking to its details.
 * The rows are already a table, so the card has no separate "Table" view.
 */
export function HighIntentAccounts({ companies = [], className, loading = false }) {
  return (
    <ChartCard
      title="High-intent companies"
      description="Top 10 by intent score: the accounts to call first"
      loading={loading}
      empty={companies.length === 0}
      emptyMessage="No company has reached high intent yet."
      className={className}
      actions={
        <Link
          to="/companies?intentLevel=High"
          className="shrink-0 rounded-md px-2 py-1 text-sm font-medium text-brand-700 hover:bg-brand-50 hover:underline"
        >
          View all
        </Link>
      }
    >
      <div className="-mx-5 -mb-5 overflow-x-auto">
        <table className="min-w-full text-sm">
          <caption className="sr-only">High-intent companies</caption>
          <thead className="border-y border-slate-100 bg-slate-50/70 text-left text-[11px] font-semibold tracking-wider text-slate-500 uppercase">
            <tr>
              <th scope="col" className="w-6/12 px-5 py-2.5">
                Company
              </th>
              <th scope="col" className="w-6/12 px-5 py-2.5">
                Intent
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {companies.map((c, i) => (
              <tr key={c._id ?? c.name} className="hover:bg-slate-50/60">
                <th scope="row" className="px-5 py-3 text-left font-normal">
                  <div className="flex items-center gap-3">
                    <span className="w-4 text-right text-xs text-slate-400 tabular-nums">
                      {i + 1}
                    </span>
                    <div className="min-w-0">
                      {c._id ? (
                        <Link
                          to={`/companies/${c._id}`}
                          className="font-semibold text-slate-900 hover:text-brand-700 hover:underline"
                        >
                          {c.name}
                        </Link>
                      ) : (
                        <span className="font-semibold text-slate-900">{c.name}</span>
                      )}
                      <p className="text-xs text-slate-500">{c.industry}</p>
                    </div>
                  </div>
                </th>
                <td className="px-5 py-3">
                  <IntentBar score={c.intentScore} level={c.intentLevel ?? 'High'} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </ChartCard>
  );
}
