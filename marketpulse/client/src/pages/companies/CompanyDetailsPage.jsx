import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { Badge } from '../../components/ui/Badge.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog.jsx';
import { EmptyState } from '../../components/ui/EmptyState.jsx';
import { ErrorState } from '../../components/ui/ErrorState.jsx';
import { Spinner } from '../../components/ui/Spinner.jsx';
import { Tabs } from '../../components/ui/Tabs.jsx';
import {
  canArchiveCompanies,
  canManageCompanies,
  STATUS_TONES,
} from '../../constants/companies.js';
import { canAccessPage } from '../../constants/navigation.js';
import { ROLES } from '../../constants/roles.js';
import { CompanyFormModal } from '../../features/companies/components/CompanyFormModal.jsx';
import { IntentBadge } from '../../features/companies/components/IntentBadge.jsx';
import { useArchiveCompany, useCompany } from '../../features/companies/companies.hooks.js';
import { useUsers } from '../../features/users/users.hooks.js';
import { ContactsList } from '../../features/contacts/components/ContactsList.jsx';
import { LeadsList } from '../../features/leads/components/LeadsList.jsx';
import { useLocalParams } from '../../hooks/useLocalParams.js';
import { useAuth } from '../../hooks/useAuth.js';
import { useQueryParams } from '../../hooks/useQueryParams.js';
import { useToast } from '../../hooks/useToast.js';
import { formatCurrency, formatDate, formatNumber } from '../../utils/formatters.js';

const BackLink = () => (
  <Link to="/companies" className="text-sm text-slate-500 hover:text-slate-800">
    ← Companies
  </Link>
);

const websiteHref = (website) => (/^https?:\/\//i.test(website) ? website : `https://${website}`);
const eventLabel = (key) => key.replaceAll('_', ' ').replace(/^./, (c) => c.toUpperCase());

function InfoPanel({ company }) {
  const rows = [
    [
      'Website',
      <a
        key="website"
        href={websiteHref(company.website)}
        target="_blank"
        rel="noopener noreferrer"
        className="break-all text-indigo-700 hover:underline"
      >
        {company.domain}
      </a>,
    ],
    ['Industry', company.industry],
    ['Location', company.location],
    ['Employees', `${formatNumber(company.employeeCount)} (${company.size})`],
    ['Annual revenue', formatCurrency(company.annualRevenue)],
    ['Assigned to', company.assignedTo?.name ?? 'Unassigned'],
    ['Last activity', formatDate(company.lastActivityAt)],
    ['Added', formatDate(company.createdAt)],
  ];
  return (
    <section
      aria-labelledby="company-info"
      className="rounded-lg bg-white p-4 ring-1 ring-slate-200"
    >
      <h2 id="company-info" className="mb-3 text-sm font-semibold text-slate-900">
        Company information
      </h2>
      <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2 lg:grid-cols-4">
        {rows.map(([label, value]) => (
          <div key={label}>
            <dt className="text-xs text-slate-500">{label}</dt>
            <dd className="text-sm text-slate-900">{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

function IntentPanel({ company }) {
  const entries = Object.entries(company.intentBreakdown ?? {}).filter(
    ([, points]) => typeof points === 'number',
  );
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <p className="text-3xl font-semibold text-slate-900 tabular-nums">{company.intentScore}</p>
        <div>
          <IntentBadge score={company.intentScore} level={company.intentLevel} />
          <p className="mt-1 text-xs text-slate-500">Intent score out of 100</p>
        </div>
      </div>
      {entries.length > 0 ? (
        <ul className="divide-y divide-slate-100 rounded-lg ring-1 ring-slate-200">
          {entries.map(([event, points]) => (
            <li key={event} className="flex justify-between px-4 py-2 text-sm">
              <span className="text-slate-700">{eventLabel(event)}</span>
              <span className="font-medium text-slate-900 tabular-nums">+{points}</span>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState
          title="No scored activity yet"
          message="Points from website visits, downloads and enquiries appear here once tracking is live (Task 08)."
        />
      )}
    </div>
  );
}

const comingSoon = (title, task) => (
  <EmptyState title={`${title} coming soon`} message={`This tab is built in Task ${task}.`} />
);

export default function CompanyDetailsPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [params, setParams] = useQueryParams({ tab: 'contacts' });
  const [isEditing, setIsEditing] = useState(false);
  const [isArchiving, setIsArchiving] = useState(false);
  // Each tab's search, filters and page stay in local state so they do not take over the URL.
  const [contactParams, setContactParams] = useLocalParams();
  const [leadParams, setLeadParams] = useLocalParams();

  const canManage = canManageCompanies(user.role);
  const companyQuery = useCompany(id);
  const repsQuery = useUsers(
    { role: ROLES.SALES_REP, isActive: 'true', limit: 100 },
    { enabled: canManage },
  );
  const archive = useArchiveCompany();
  // Stable identity: the form modals reset whenever their `company` prop changes.
  const { _id: companyId, name: companyName } = companyQuery.data ?? {};
  const companyRef = useMemo(
    () => (companyId ? { _id: companyId, name: companyName } : undefined),
    [companyId, companyName],
  );

  if (companyQuery.isPending) {
    return (
      <div className="flex justify-center py-24">
        <Spinner className="size-8" label="Loading company" />
      </div>
    );
  }

  if (companyQuery.error) {
    const notFound = companyQuery.error.status === 404;
    return (
      <>
        <BackLink />
        <div className="mt-4 rounded-lg bg-white ring-1 ring-slate-200">
          <ErrorState
            title={notFound ? 'Company not found' : 'Something went wrong'}
            message={
              notFound
                ? 'It may have been archived, or it is not assigned to you.'
                : companyQuery.error.message
            }
            onRetry={notFound ? undefined : companyQuery.refetch}
          />
        </div>
      </>
    );
  }

  const company = companyQuery.data;

  const confirmArchive = async () => {
    try {
      await archive.mutateAsync(company._id);
      toast.success(`${company.name} has been archived`);
      navigate('/companies', { replace: true });
    } catch (error) {
      toast.error(error.message);
      setIsArchiving(false);
    }
  };

  const tabs = [
    {
      id: 'contacts',
      label: 'Contacts',
      content: (
        <ContactsList params={contactParams} setParams={setContactParams} company={companyRef} />
      ),
    },
    canAccessPage(user.role, 'leads') && {
      id: 'leads',
      label: 'Leads',
      content: <LeadsList params={leadParams} setParams={setLeadParams} company={companyRef} />,
    },
    { id: 'activity', label: 'Activity', content: comingSoon('Activity timeline', '07') },
    { id: 'intent', label: 'Intent breakdown', content: <IntentPanel company={company} /> },
  ].filter(Boolean);

  return (
    <>
      <BackLink />
      <div className="mt-2 mb-6 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-xl font-semibold break-words text-slate-900 sm:text-2xl">
            {company.name}
          </h1>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <Badge tone={STATUS_TONES[company.status]}>{company.status}</Badge>
            <IntentBadge score={company.intentScore} level={company.intentLevel} />
            <span className="text-sm text-slate-500">
              {company.industry} · {company.location}
            </span>
          </div>
        </div>
        {canManage && (
          <div className="flex shrink-0 gap-2">
            <Button variant="secondary" onClick={() => setIsEditing(true)}>
              Edit
            </Button>
            {canArchiveCompanies(user.role) && (
              <Button variant="danger" onClick={() => setIsArchiving(true)}>
                Archive
              </Button>
            )}
          </div>
        )}
      </div>

      <InfoPanel company={company} />

      <div className="mt-6 rounded-lg bg-white p-4 ring-1 ring-slate-200">
        <Tabs
          label="Company records"
          tabs={tabs}
          active={params.tab}
          onChange={(tab) => setParams({ tab }, { resetPage: false })}
        />
      </div>

      {canManage && (
        <CompanyFormModal
          open={isEditing}
          company={company}
          reps={repsQuery.data?.items ?? []}
          onClose={() => setIsEditing(false)}
        />
      )}
      <ConfirmDialog
        open={isArchiving}
        title="Archive company?"
        message={`${company.name} will be hidden from company lists. Its contacts, leads and activity history are kept.`}
        confirmLabel="Archive"
        isLoading={archive.isPending}
        onConfirm={confirmArchive}
        onCancel={() => setIsArchiving(false)}
      />
    </>
  );
}
