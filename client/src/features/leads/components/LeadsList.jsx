import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { DataTable } from '../../../components/data/DataTable.jsx';
import { FilterBar } from '../../../components/data/FilterBar.jsx';
import { Pagination } from '../../../components/data/Pagination.jsx';
import { Button } from '../../../components/ui/Button.jsx';
import { LEAD_STATUSES, UNASSIGNED } from '../../../constants/leads.js';
import { formatCurrency, formatDate } from '../../../utils/formatters.js';
import { useLeads } from '../leads.hooks.js';
import { useAssignableReps } from '../useAssignableReps.js';
import { LeadFormModal } from './LeadFormModal.jsx';
import { LeadStatusBadge } from './LeadStatusBadge.jsx';

const CLOSED = ['Converted', 'Lost'];
const isOverdue = (lead) =>
  lead.nextFollowUpAt &&
  !CLOSED.includes(lead.status) &&
  new Date(lead.nextFollowUpAt) < new Date();

/**
 * Filterable, paginated leads table with "New lead". Used by the Leads page (params in the URL)
 * and a company's Leads tab (`company` fixed).
 */
export function LeadsList({ params, setParams, company }) {
  const navigate = useNavigate();
  const [creating, setCreating] = useState(false);
  const reps = useAssignableReps();

  const leadsQuery = useLeads({
    page: Number(params.page) || 1,
    limit: 20,
    sort: params.sort,
    status: params.status,
    assignedTo: params.assignedTo,
    companyId: company?._id,
  });

  const filters = useMemo(() => {
    const list = [
      {
        name: 'status',
        label: 'Status',
        options: LEAD_STATUSES.map((value) => ({ value, label: value })),
      },
    ];
    if (reps) {
      list.push({
        name: 'assignedTo',
        label: 'Assigned to',
        options: [
          { value: UNASSIGNED, label: 'Unassigned' },
          ...reps.map((rep) => ({ value: rep._id, label: rep.name })),
        ],
      });
    }
    return list;
  }, [reps]);

  const columns = [
    {
      key: 'title',
      header: 'Lead',
      sortField: 'title',
      render: (l) => (
        <div className="min-w-40">
          <Link
            to={`/leads/${l._id}`}
            className="font-medium text-slate-900 hover:text-indigo-700 hover:underline"
          >
            {l.title}
          </Link>
          <p className="text-xs text-slate-500">
            {l.contact ? `${l.contact.firstName} ${l.contact.lastName}` : 'No contact'}
          </p>
        </div>
      ),
    },
  ];
  if (!company) {
    columns.push({
      key: 'company',
      header: 'Company',
      className: 'hidden sm:table-cell',
      render: (l) => (
        <Link to={`/companies/${l.company?._id}`} className="hover:text-indigo-700 hover:underline">
          {l.company?.name}
        </Link>
      ),
    });
  }
  columns.push(
    { key: 'status', header: 'Status', render: (l) => <LeadStatusBadge status={l.status} /> },
    {
      key: 'estimatedValue',
      header: 'Value',
      sortField: 'estimatedValue',
      className: 'whitespace-nowrap',
      render: (l) => (
        <span className="tabular-nums" title={formatCurrency(l.estimatedValue)}>
          {formatCurrency(l.estimatedValue, { compact: true })}
        </span>
      ),
    },
    {
      key: 'nextFollowUpAt',
      header: 'Follow-up',
      sortField: 'nextFollowUpAt',
      className: 'hidden md:table-cell whitespace-nowrap',
      render: (l) =>
        isOverdue(l) ? (
          <span className="font-medium text-red-600">{formatDate(l.nextFollowUpAt)} · overdue</span>
        ) : (
          formatDate(l.nextFollowUpAt)
        ),
    },
    {
      key: 'assignedTo',
      header: 'Assigned to',
      className: 'hidden lg:table-cell',
      render: (l) => l.assignedTo?.name ?? <span className="text-slate-400">Unassigned</span>,
    },
  );

  const isFiltered = Boolean(params.status || params.assignedTo);

  return (
    <>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <FilterBar
          filters={filters}
          values={params}
          onChange={(name, value) => setParams({ [name]: value })}
          onReset={() => setParams({ status: '', assignedTo: '' })}
        />
        <Button onClick={() => setCreating(true)} className="mb-4 shrink-0">
          + New lead
        </Button>
      </div>
      <DataTable
        caption="Leads"
        columns={columns}
        rows={leadsQuery.data?.items}
        isLoading={leadsQuery.isPending}
        error={leadsQuery.error}
        onRetry={leadsQuery.refetch}
        sort={params.sort ?? '-createdAt'}
        onSortChange={(sort) => setParams({ sort })}
        emptyTitle={isFiltered ? 'No leads match these filters' : 'No leads yet'}
        emptyMessage={isFiltered ? 'Try another status or assignee.' : undefined}
      />
      {leadsQuery.data?.meta && (
        <Pagination {...leadsQuery.data.meta} onPageChange={(next) => setParams({ page: next })} />
      )}
      <LeadFormModal
        open={creating}
        company={company}
        reps={reps}
        onClose={() => setCreating(false)}
        onCreated={(lead) => navigate(`/leads/${lead._id}`)}
      />
    </>
  );
}
