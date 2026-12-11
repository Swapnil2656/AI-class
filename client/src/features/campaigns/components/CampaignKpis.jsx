import { formatNumber } from '../../../utils/formatters.js';

function Kpi({ label, value, note, children }) {
  return (
    <div className="rounded-lg bg-white p-4 ring-1 ring-slate-200">
      <dt className="text-xs font-medium text-slate-500">{label}</dt>
      <dd className="mt-1 text-2xl font-semibold text-slate-900 tabular-nums">{value}</dd>
      {note && <dd className="mt-0.5 text-xs text-slate-500">{note}</dd>}
      {children}
    </div>
  );
}

/** Campaign performance cards. Every number comes from the server (decisions.md A-04, A-05, Q-05). */
export function CampaignKpis({ analytics }) {
  const {
    targetedCompanies,
    contactsTargeted,
    enquiries,
    convertedLeads,
    companiesConverted,
    conversionRate,
    targetConversions,
    targetReached,
  } = analytics;
  const progress = targetConversions
    ? Math.min(100, (convertedLeads / targetConversions) * 100)
    : 0;

  return (
    <dl className="grid grid-cols-2 gap-3 lg:grid-cols-5" aria-label="Campaign performance">
      <Kpi label="Targeted companies" value={formatNumber(targetedCompanies)} />
      <Kpi label="Contacts targeted" value={formatNumber(contactsTargeted)} />
      <Kpi
        label="Enquiries"
        value={formatNumber(enquiries)}
        note="Contact forms in the campaign dates"
      />
      <Kpi
        label="Converted leads"
        value={formatNumber(convertedLeads)}
        note={
          targetConversions
            ? targetReached
              ? `Target of ${targetConversions} reached`
              : `Target ${targetConversions}`
            : 'No target set'
        }
      >
        {targetConversions != null && (
          <dd
            className="mt-2 h-1.5 rounded-full bg-slate-100"
            role="progressbar"
            aria-label="Progress to target"
            aria-valuemin={0}
            aria-valuemax={targetConversions}
            aria-valuenow={Math.min(convertedLeads, targetConversions)}
          >
            <div
              className={`h-1.5 rounded-full ${targetReached ? 'bg-green-500' : 'bg-indigo-500'}`}
              style={{ width: `${progress}%` }}
            />
          </dd>
        )}
      </Kpi>
      <Kpi
        label="Conversion rate"
        value={`${conversionRate}%`}
        note={`${companiesConverted} of ${targetedCompanies} companies converted`}
      />
    </dl>
  );
}
