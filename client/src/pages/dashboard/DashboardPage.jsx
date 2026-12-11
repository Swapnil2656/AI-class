import { BarChartCard } from '../../components/charts/BarChartCard.jsx';
import { LineChartCard } from '../../components/charts/LineChartCard.jsx';
import { StatCard } from '../../components/charts/StatCard.jsx';
import { ErrorState } from '../../components/ui/ErrorState.jsx';
import { HighIntentAccounts } from '../../features/companies/components/HighIntentAccounts.jsx';
import { PageHeader } from '../../components/ui/PageHeader.jsx';
import { ROLES } from '../../constants/roles.js';
import { useDashboard } from '../../features/analytics/analytics.hooks.js';
import { useAuth } from '../../hooks/useAuth.js';
import { formatCurrency, formatNumber } from '../../utils/formatters.js';

// Every number comes from GET /api/analytics/dashboard (architecture R4); this page only
// formats it. A widget the server leaves out for the caller's role is not shown.

const DESCRIPTIONS = {
  [ROLES.ADMIN]: 'Every company, lead and campaign.',
  [ROLES.SALES_MANAGER]: "Your team's leads and unassigned leads, with all companies.",
  [ROLES.SALES_REP]: 'Your companies, contacts and leads.',
  [ROLES.MARKETING_MANAGER]: 'Companies, buying intent and campaigns.',
};

const percent = (v) => `${v}%`;
const compactMoney = (v) => formatCurrency(v, { compact: true });

const KPIS = [
  { key: 'totalCompanies', label: 'Companies' },
  { key: 'totalContacts', label: 'Contacts' },
  { key: 'totalLeads', label: 'Leads' },
  { key: 'highIntentAccounts', label: 'High-intent accounts', note: () => 'Intent level High' },
  { key: 'activeCampaigns', label: 'Active campaigns' },
  { key: 'convertedLeads', label: 'Converted leads' },
  {
    key: 'conversionRate',
    label: 'Conversion rate',
    format: percent,
    note: (m) => `${formatNumber(m.convertedLeads)} of ${formatNumber(m.totalLeads)} leads`,
  },
  {
    key: 'revenuePipeline',
    label: 'Revenue pipeline',
    format: compactMoney,
    note: (m) => `${formatCurrency(m.revenuePipeline)} in open leads`,
  },
];

const monthFormat = new Intl.DateTimeFormat('en-IN', {
  month: 'short',
  year: '2-digit',
  timeZone: 'UTC',
});
const formatMonth = (month) => monthFormat.format(new Date(`${month}-01T00:00:00Z`));
const todayFormat = new Intl.DateTimeFormat('en-IN', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
});

const KPI_GRID = 'grid grid-cols-2 gap-3 sm:grid-cols-4';
const WIDE = 'lg:col-span-2';

/** Placeholders while the first response is on its way. */
function LoadingDashboard() {
  return (
    <>
      <dl className={KPI_GRID} aria-label="Key metrics">
        {KPIS.slice(0, 4).map((k) => (
          <StatCard key={k.key} label={k.label} loading />
        ))}
      </dl>
      <div className="grid gap-4 lg:grid-cols-3">
        <HighIntentAccounts loading className={WIDE} />
        <BarChartCard title="Leads by status" series={[{ key: 'count' }]} loading />
      </div>
    </>
  );
}

export default function DashboardPage() {
  const { user } = useAuth();
  const { data, isLoading, isError, refetch } = useDashboard();

  let content;
  if (isLoading) {
    content = <LoadingDashboard />;
  } else if (isError) {
    content = <ErrorState message="The dashboard could not be loaded." onRetry={refetch} />;
  } else {
    const { metrics, charts } = data;
    const kpis = KPIS.filter((k) => metrics[k.key] !== undefined);
    content = (
      <>
        <dl className={KPI_GRID} aria-label="Key metrics">
          {kpis.map((k) => (
            <StatCard
              key={k.key}
              label={k.label}
              value={(k.format ?? formatNumber)(metrics[k.key])}
              note={k.note?.(metrics)}
            />
          ))}
        </dl>

        <div className="grid gap-4 lg:grid-cols-3">
          {charts.highIntentCompanies && (
            <HighIntentAccounts companies={charts.highIntentCompanies} className={WIDE} />
          )}
          {charts.leadsByStatus && (
            <BarChartCard
              title="Leads by status"
              description="All seven pipeline stages"
              data={charts.leadsByStatus}
              categoryKey="status"
              categoryLabel="Status"
              series={[{ key: 'count', name: 'Leads' }]}
              rows
              formatValue={formatNumber}
              emptyMessage="Leads appear here once they are created."
            />
          )}
          {charts.monthlyLeads && (
            <LineChartCard
              className={WIDE}
              title="Monthly lead generation"
              description="Leads created in each of the last 12 months"
              data={charts.monthlyLeads}
              xKey="month"
              xLabel="Month"
              yKey="count"
              yLabel="Leads"
              formatX={formatMonth}
              formatY={formatNumber}
              emptyMessage="No leads were created in the last 12 months."
            />
          )}
          {charts.companiesByIndustry && (
            <BarChartCard
              title="Companies by industry"
              data={charts.companiesByIndustry}
              categoryKey="industry"
              categoryLabel="Industry"
              series={[{ key: 'count', name: 'Companies' }]}
              rows
              formatValue={formatNumber}
              emptyMessage="Companies appear here once they are added."
            />
          )}
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          {charts.campaignPerformance && (
            <BarChartCard
              title="Campaign performance"
              description="Latest active and completed campaigns, within their dates"
              data={charts.campaignPerformance}
              categoryKey="name"
              categoryLabel="Campaign"
              series={[
                { key: 'enquiries', name: 'Enquiries' },
                { key: 'convertedLeads', name: 'Converted leads' },
              ]}
              rows
              formatValue={formatNumber}
              extraColumns={[
                { key: 'targetedCompanies', label: 'Companies', format: formatNumber },
                { key: 'conversionRate', label: 'Conversion rate', format: percent },
              ]}
              empty={charts.campaignPerformance.length === 0}
              emptyMessage="Active and completed campaigns appear here."
            />
          )}
          {charts.repPerformance && (
            <BarChartCard
              title="Sales rep performance"
              description={user?.role === ROLES.SALES_MANAGER ? 'Your team' : 'All sales reps'}
              data={charts.repPerformance}
              categoryKey="name"
              categoryLabel="Sales rep"
              series={[
                { key: 'totalLeads', name: 'Leads' },
                { key: 'convertedLeads', name: 'Converted' },
              ]}
              rows
              formatValue={formatNumber}
              extraColumns={[
                { key: 'conversionRate', label: 'Conversion rate', format: percent },
                { key: 'pipelineValue', label: 'Open pipeline', format: compactMoney },
              ]}
              empty={charts.repPerformance.length === 0}
              emptyMessage="Sales reps appear here once they exist."
            />
          )}
        </div>
      </>
    );
  }

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow={todayFormat.format(new Date())}
        title="Dashboard"
        description={DESCRIPTIONS[user?.role]}
      />
      {content}
    </div>
  );
}
