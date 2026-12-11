import { useState } from 'react';
import { Link } from 'react-router';
import { DataTable } from '../../../components/data/DataTable.jsx';
import { Pagination } from '../../../components/data/Pagination.jsx';
import { Button } from '../../../components/ui/Button.jsx';
import { useToast } from '../../../hooks/useToast.js';
import { formatDate } from '../../../utils/formatters.js';
import { IntentBadge } from '../../companies/components/IntentBadge.jsx';
import {
  useAddAccounts,
  useCampaignAccounts,
  useMatchingCompanies,
  useRemoveAccount,
} from '../campaigns.hooks.js';

const LIMIT = 10;

const companyColumns = (company) => [
  {
    key: 'name',
    header: 'Company',
    render: (row) => {
      const c = company(row);
      return (
        <div className="min-w-24">
          <Link
            to={`/companies/${c._id}`}
            className="font-medium text-slate-900 hover:text-indigo-700 hover:underline"
          >
            {c.name}
          </Link>
          <p className="text-xs text-slate-500">
            {c.industry} · {c.location}
          </p>
        </div>
      );
    },
  },
  {
    key: 'size',
    header: 'Size',
    className: 'hidden sm:table-cell',
    render: (row) => company(row).size,
  },
  {
    key: 'intent',
    header: 'Intent',
    render: (row) => (
      <IntentBadge score={company(row).intentScore} level={company(row).intentLevel} />
    ),
  },
];

function Section({ title, description, actions, children }) {
  return (
    <section className="space-y-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
          {description && <p className="text-xs text-slate-500">{description}</p>}
        </div>
        {actions}
      </div>
      {children}
    </section>
  );
}

function MatchingCompanies({ campaignId }) {
  const toast = useToast();
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState(() => new Set());
  const query = useMatchingCompanies(campaignId, { page, limit: LIMIT });
  const add = useAddAccounts();
  const rows = query.data?.items ?? [];
  const selectable = rows.filter((c) => !c.alreadyAdded);

  const toggle = (id) =>
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const allOnPage = selectable.length > 0 && selectable.every((c) => selected.has(c._id));
  const togglePage = () =>
    setSelected((current) => {
      const next = new Set(current);
      for (const c of selectable) {
        if (allOnPage) next.delete(c._id);
        else next.add(c._id);
      }
      return next;
    });

  const addSelected = async () => {
    try {
      const { added } = await add.mutateAsync({ id: campaignId, companyIds: [...selected] });
      toast.success(`${added} ${added === 1 ? 'company' : 'companies'} added to the campaign`);
      setSelected(new Set());
    } catch (error) {
      toast.error(error.message);
    }
  };

  const columns = [
    {
      key: 'select',
      header: <span className="sr-only">Select</span>,
      render: (c) =>
        c.alreadyAdded ? (
          <span className="font-semibold text-green-600" title="Already in the campaign">
            ✓<span className="sr-only">Added</span>
          </span>
        ) : (
          <input
            type="checkbox"
            aria-label={`Select ${c.name}`}
            className="size-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-600"
            checked={selected.has(c._id)}
            onChange={() => toggle(c._id)}
          />
        ),
    },
    ...companyColumns((c) => c),
  ];

  return (
    <Section
      title="Matching companies"
      description="Companies that meet every target criterion, highest intent first."
      actions={
        <div className="flex gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={togglePage}
            disabled={selectable.length === 0}
          >
            {allOnPage ? 'Clear page' : 'Select page'}
          </Button>
          <Button
            size="sm"
            onClick={addSelected}
            disabled={selected.size === 0}
            isLoading={add.isPending}
          >
            Add selected ({selected.size})
          </Button>
        </div>
      }
    >
      <DataTable
        caption="Matching companies"
        columns={columns}
        rows={rows}
        isLoading={query.isPending}
        error={query.error}
        onRetry={query.refetch}
        emptyTitle="No companies match"
        emptyMessage="Widen the target criteria or lower the minimum intent score."
      />
      {query.data && <Pagination {...query.data.meta} onPageChange={setPage} />}
    </Section>
  );
}

function CampaignAccounts({ campaignId, canEdit }) {
  const toast = useToast();
  const [page, setPage] = useState(1);
  const query = useCampaignAccounts(campaignId, { page, limit: LIMIT });
  const remove = useRemoveAccount();

  const removeOne = async (company) => {
    try {
      await remove.mutateAsync({ id: campaignId, companyId: company._id });
      toast.success(`${company.name} removed from the campaign`);
    } catch (error) {
      toast.error(error.message);
    }
  };

  const columns = [
    ...companyColumns((a) => a.company),
    {
      key: 'added',
      header: 'Added',
      className: 'hidden md:table-cell whitespace-nowrap',
      render: (a) => (
        <span className="text-slate-600">
          {formatDate(a.createdAt)}
          {a.addedBy && <span className="block text-xs text-slate-500">by {a.addedBy.name}</span>}
        </span>
      ),
    },
  ];
  if (canEdit) {
    columns.push({
      key: 'remove',
      header: <span className="sr-only">Remove</span>,
      render: (a) => (
        <Button
          variant="ghost"
          size="sm"
          aria-label={`Remove ${a.company.name}`}
          disabled={remove.isPending}
          onClick={() => removeOne(a.company)}
        >
          <span className="hidden sm:inline">Remove</span>
          <span className="sm:hidden" aria-hidden="true">
            ✕
          </span>
        </Button>
      ),
    });
  }

  return (
    <Section
      title="Companies in this campaign"
      description={query.data ? `${query.data.meta.total} targeted` : undefined}
    >
      <DataTable
        caption="Companies in this campaign"
        columns={columns}
        rows={query.data?.items}
        rowKey={(a) => a._id}
        isLoading={query.isPending}
        error={query.error}
        onRetry={query.refetch}
        emptyTitle="No companies added yet"
        emptyMessage={canEdit ? 'Pick companies from the matching list above.' : undefined}
      />
      {query.data && <Pagination {...query.data.meta} onPageChange={setPage} />}
    </Section>
  );
}

/** Audience tab: matching companies to add (creator or Admin only) and the current accounts. */
export function CampaignAudience({ campaignId, canEdit }) {
  return (
    <div className="space-y-8">
      {canEdit && <MatchingCompanies campaignId={campaignId} />}
      <CampaignAccounts campaignId={campaignId} canEdit={canEdit} />
    </div>
  );
}
