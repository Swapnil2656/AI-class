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
import { Icon } from '../../components/ui/Icon.jsx';
import { IntentBreakdown } from '../../features/companies/components/IntentBreakdown.jsx';
import { IntentSummary } from '../../features/companies/components/IntentSummary.jsx';
import { useArchiveCompany, useCompany } from '../../features/companies/companies.hooks.js';
import { useUsers } from '../../features/users/users.hooks.js';
import { ActivityTimeline } from '../../features/activities/components/ActivityTimeline.jsx';
import { ContactsList } from '../../features/contacts/components/ContactsList.jsx';
import { LeadsList } from '../../features/leads/components/LeadsList.jsx';
import { useLocalParams } from '../../hooks/useLocalParams.js';
import { AddFollowUpTask } from '../../features/tasks/components/AddFollowUpTask.jsx';
import { useAuth } from '../../hooks/useAuth.js';
import { useQueryParams } from '../../hooks/useQueryParams.js';
import { useToast } from '../../hooks/useToast.js';
import { formatCurrency, formatDate, formatNumber, initials } from '../../utils/formatters.js';

const BackLink = () => (
  <Link
    to="/companies"
    className="inline-flex items-center gap-1.5 rounded text-sm text-slate-500 hover:text-slate-800"
  >
    <Icon name="arrowLeft" className="size-4" />
    Companies
  </Link>
);

const websiteHref = (website) => (/^https?:\/\//i.test(website) ? website : `https://${website}`);
function InfoPanel({ company }) {
  const rows = [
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
      className="rounded-xl bg-white p-5 ring-1 ring-slate-200"
    >
      <h2 id="company-info" className="mb-3 text-base font-semibold text-slate-900">
        Company information
      </h2>
      <dl className="divide-y divide-slate-100">
        {rows.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-4 py-2.5 text-sm">
            <dt className="text-slate-500">{label}</dt>
            <dd className="text-right font-medium text-slate-900">{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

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
    { id: 'activity', label: 'Activity', content: <ActivityTimeline companyId={company._id} /> },
    {
      id: 'intent',
      label: 'Intent breakdown',
      content: (
        <IntentBreakdown
          score={company.intentScore}
          level={company.intentLevel}
          breakdown={company.intentBreakdown}
        />
      ),
    },
  ].filter(Boolean);

  return (
    <>
      <BackLink />
      <section className="mt-3 mb-4 flex flex-col gap-4 rounded-xl bg-white p-5 ring-1 ring-slate-200 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center gap-4">
          <span
            aria-hidden="true"
            className="flex size-14 shrink-0 items-center justify-center rounded-2xl bg-navy-950 font-display text-xl font-bold text-white"
          >
            {initials(company.name)}
          </span>
          <div className="min-w-0">
            <h1 className="font-display text-2xl font-semibold tracking-tight break-words text-slate-900 sm:text-[28px]">
              {company.name}
            </h1>
            <a
              href={websiteHref(company.website)}
              target="_blank"
              rel="noopener noreferrer"
              className="text-sm break-all text-brand-700 hover:underline"
            >
              {company.domain}
            </a>
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              <Badge tone={STATUS_TONES[company.status]}>{company.status}</Badge>
              <Badge>{company.industry}</Badge>
              <Badge>{company.location}</Badge>
              <Badge>{company.size}</Badge>
            </div>
          </div>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          <AddFollowUpTask company={company} />
          {canManage && (
            <Button variant="secondary" onClick={() => setIsEditing(true)}>
              Edit
            </Button>
          )}
          {canManage && canArchiveCompanies(user.role) && (
            <Button variant="danger" onClick={() => setIsArchiving(true)}>
              Archive
            </Button>
          )}
        </div>
      </section>

      <div className="flex flex-col gap-4 lg:flex-row lg:items-start">
        <div className="flex min-w-0 flex-1 flex-col gap-4">
          <IntentSummary
            company={company}
            onShowBreakdown={() => setParams({ tab: 'intent' }, { resetPage: false })}
          />
          <div className="rounded-xl bg-white p-5 ring-1 ring-slate-200">
            <Tabs
              label="Company records"
              tabs={tabs}
              active={params.tab}
              onChange={(tab) => setParams({ tab }, { resetPage: false })}
            />
          </div>
        </div>
        <aside className="w-full lg:w-80 lg:shrink-0">
          <InfoPanel company={company} />
        </aside>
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
