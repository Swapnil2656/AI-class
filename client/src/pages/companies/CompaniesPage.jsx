import { useCallback, useMemo, useState } from 'react';
import { Link } from 'react-router';
import { DataTable } from '../../components/data/DataTable.jsx';
import { FilterBar } from '../../components/data/FilterBar.jsx';
import { Pagination } from '../../components/data/Pagination.jsx';
import { SearchInput } from '../../components/data/SearchInput.jsx';
import { Badge } from '../../components/ui/Badge.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog.jsx';
import { PageHeader } from '../../components/ui/PageHeader.jsx';
import {
  canArchiveCompanies,
  canManageCompanies,
  COMPANY_SIZE_HINTS,
  COMPANY_SIZES,
  COMPANY_STATUSES,
  INTENT_LEVELS,
  STATUS_TONES,
} from '../../constants/companies.js';
import { ROLES } from '../../constants/roles.js';
import { CompanyFormModal } from '../../features/companies/components/CompanyFormModal.jsx';
import { IntentBar } from '../../features/companies/components/IntentBar.jsx';
import {
  useArchiveCompany,
  useCompanies,
  useCompanyFilters,
} from '../../features/companies/companies.hooks.js';
import { useUsers } from '../../features/users/users.hooks.js';
import { useAuth } from '../../hooks/useAuth.js';
import { useQueryParams } from '../../hooks/useQueryParams.js';
import { useToast } from '../../hooks/useToast.js';
import { formatCurrency, initials } from '../../utils/formatters.js';

const FILTER_NAMES = ['industry', 'location', 'size', 'status', 'intentLevel'];
const toOptions = (values = [], labels = {}) =>
  values.map((value) => ({ value, label: labels[value] ? `${value} (${labels[value]})` : value }));

export default function CompaniesPage() {
  const { user } = useAuth();
  const toast = useToast();
  const [params, setParams] = useQueryParams({ sort: '-intentScore' });
  const [editing, setEditing] = useState(null); // null = closed, {} = create, company = edit
  const [toArchive, setToArchive] = useState(null);

  const canManage = canManageCompanies(user.role);
  const canArchive = canArchiveCompanies(user.role);

  const page = Number(params.page) || 1;
  const companiesQuery = useCompanies({
    page,
    limit: 20,
    sort: params.sort,
    search: params.search,
    ...Object.fromEntries(FILTER_NAMES.map((name) => [name, params[name]])),
  });
  const filterValues = useCompanyFilters();
  // Admins see every active rep; a Sales Manager's /users list is already their own team.
  const repsQuery = useUsers(
    { role: ROLES.SALES_REP, isActive: 'true', limit: 100 },
    { enabled: canManage },
  );
  const archive = useArchiveCompany();

  const filters = useMemo(
    () => [
      { name: 'industry', label: 'Industry', options: toOptions(filterValues.data?.industries) },
      { name: 'location', label: 'Location', options: toOptions(filterValues.data?.locations) },
      { name: 'size', label: 'Size', options: toOptions(COMPANY_SIZES, COMPANY_SIZE_HINTS) },
      { name: 'status', label: 'Status', options: toOptions(COMPANY_STATUSES) },
      { name: 'intentLevel', label: 'Intent', options: toOptions(INTENT_LEVELS) },
    ],
    [filterValues.data],
  );

  const onSearch = useCallback((search) => setParams({ search }), [setParams]);
  const isFiltered = Boolean(params.search) || FILTER_NAMES.some((name) => params[name]);

  const confirmArchive = async () => {
    try {
      await archive.mutateAsync(toArchive._id);
      toast.success(`${toArchive.name} has been archived`);
      setToArchive(null);
    } catch (error) {
      toast.error(error.message);
    }
  };

  const columns = [
    {
      key: 'name',
      header: 'Company',
      sortField: 'name',
      render: (c) => (
        <div className="flex min-w-48 items-center gap-3">
          <span
            aria-hidden="true"
            className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-navy-950 font-display text-xs font-bold text-white"
          >
            {initials(c.name)}
          </span>
          <div className="min-w-0">
            <Link
              to={`/companies/${c._id}`}
              className="font-semibold text-slate-900 hover:text-brand-700 hover:underline"
            >
              {c.name}
            </Link>
            <p className="text-xs text-slate-500">{c.domain}</p>
          </div>
        </div>
      ),
    },
    {
      key: 'industry',
      header: 'Industry',
      className: 'hidden md:table-cell',
    },
    { key: 'location', header: 'Location', className: 'hidden lg:table-cell' },
    { key: 'size', header: 'Size', className: 'hidden lg:table-cell' },
    {
      key: 'annualRevenue',
      header: 'Revenue',
      sortField: 'annualRevenue',
      className: 'whitespace-nowrap',
      render: (c) => (
        <span className="tabular-nums" title={formatCurrency(c.annualRevenue)}>
          {formatCurrency(c.annualRevenue, { compact: true })}
        </span>
      ),
    },
    {
      key: 'intentScore',
      header: 'Intent',
      sortField: 'intentScore',
      render: (c) => <IntentBar score={c.intentScore} level={c.intentLevel} />,
    },
    {
      key: 'status',
      header: 'Status',
      className: 'hidden sm:table-cell',
      render: (c) => <Badge tone={STATUS_TONES[c.status]}>{c.status}</Badge>,
    },
    {
      key: 'assignedTo',
      header: 'Assigned to',
      className: 'hidden xl:table-cell',
      render: (c) => c.assignedTo?.name ?? <span className="text-slate-400">Unassigned</span>,
    },
  ];

  if (canManage) {
    columns.push({
      key: 'actions',
      header: <span className="sr-only">Actions</span>,
      className: 'text-right',
      render: (c) => (
        <div className="flex justify-end gap-1">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setEditing(c)}
            aria-label={`Edit ${c.name}`}
          >
            Edit
          </Button>
          {canArchive && (
            <Button
              variant="ghost"
              size="sm"
              className="text-red-600"
              onClick={() => setToArchive(c)}
              aria-label={`Archive ${c.name}`}
            >
              Archive
            </Button>
          )}
        </div>
      ),
    });
  }

  const resetFilters = () => {
    setParams(Object.fromEntries([...FILTER_NAMES, 'search'].map((name) => [name, ''])));
  };

  return (
    <>
      <PageHeader
        title="Companies"
        description={
          user.role === ROLES.SALES_REP
            ? 'The accounts assigned to you, ranked by buying intent.'
            : 'Target accounts ranked by buying intent. Search, filter and sort to find who to call next.'
        }
        actions={canManage && <Button onClick={() => setEditing({})}>+ Add company</Button>}
      />
      <section
        aria-label="Search and filters"
        className="mb-4 space-y-3 rounded-xl bg-white p-4 ring-1 ring-slate-200"
      >
        <SearchInput
          value={params.search ?? ''}
          onSearch={onSearch}
          label="Search companies by name"
          placeholder="Search by name…"
        />
        <FilterBar
          className=""
          filters={filters}
          values={params}
          onChange={(name, value) => setParams({ [name]: value })}
          onReset={resetFilters}
        />
      </section>
      <DataTable
        caption="Companies"
        columns={columns}
        rows={companiesQuery.data?.items}
        isLoading={companiesQuery.isPending}
        error={companiesQuery.error}
        onRetry={companiesQuery.refetch}
        sort={params.sort}
        onSortChange={(sort) => setParams({ sort })}
        emptyTitle={isFiltered ? 'No companies match these filters' : 'No companies yet'}
        emptyMessage={
          isFiltered
            ? 'Try a different search or clear the filters.'
            : user.role === ROLES.SALES_REP
              ? 'No companies are assigned to you yet.'
              : undefined
        }
        emptyAction={
          isFiltered ? (
            <Button variant="secondary" size="sm" onClick={resetFilters}>
              Clear filters
            </Button>
          ) : (
            canManage && (
              <Button size="sm" onClick={() => setEditing({})}>
                + Add company
              </Button>
            )
          )
        }
      />
      {companiesQuery.data?.meta && (
        <Pagination
          {...companiesQuery.data.meta}
          onPageChange={(next) => setParams({ page: next })}
        />
      )}

      {canManage && (
        <CompanyFormModal
          open={editing !== null}
          company={editing?._id ? editing : null}
          reps={repsQuery.data?.items ?? []}
          onClose={() => setEditing(null)}
        />
      )}
      <ConfirmDialog
        open={Boolean(toArchive)}
        title="Archive company?"
        message={`${toArchive?.name} will be hidden from company lists. Its contacts, leads and activity history are kept.`}
        confirmLabel="Archive"
        isLoading={archive.isPending}
        onConfirm={confirmArchive}
        onCancel={() => setToArchive(null)}
      />
    </>
  );
}
