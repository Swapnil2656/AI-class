import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { DataTable } from '../../components/data/DataTable.jsx';
import { FilterBar } from '../../components/data/FilterBar.jsx';
import { Pagination } from '../../components/data/Pagination.jsx';
import { Button } from '../../components/ui/Button.jsx';
import { PageHeader } from '../../components/ui/PageHeader.jsx';
import { CAMPAIGN_STATUSES, canCreateCampaigns } from '../../constants/campaigns.js';
import { CampaignFormModal } from '../../features/campaigns/components/CampaignFormModal.jsx';
import { CampaignStatusBadge } from '../../features/campaigns/components/CampaignStatusBadge.jsx';
import { useCampaigns } from '../../features/campaigns/campaigns.hooks.js';
import { describeTarget } from '../../features/campaigns/describeTarget.js';
import { useAuth } from '../../hooks/useAuth.js';
import { useQueryParams } from '../../hooks/useQueryParams.js';
import { formatDate, formatNumber } from '../../utils/formatters.js';

const FILTERS = [
  {
    name: 'status',
    label: 'Status',
    options: CAMPAIGN_STATUSES.map((value) => ({ value, label: value })),
  },
];

const columns = [
  {
    key: 'name',
    header: 'Campaign',
    render: (c) => (
      <div className="min-w-44">
        <Link
          to={`/campaigns/${c._id}`}
          className="font-medium text-slate-900 hover:text-indigo-700 hover:underline"
        >
          {c.name}
        </Link>
        <p className="text-xs text-slate-500">{describeTarget(c)}</p>
      </div>
    ),
  },
  { key: 'status', header: 'Status', render: (c) => <CampaignStatusBadge status={c.status} /> },
  {
    key: 'dates',
    header: 'Dates',
    className: 'hidden sm:table-cell whitespace-nowrap',
    render: (c) => `${formatDate(c.startDate)} – ${formatDate(c.endDate)}`,
  },
  {
    key: 'targeted',
    header: 'Companies',
    className: 'text-right tabular-nums',
    render: (c) => formatNumber(c.targetedCompanies),
  },
  {
    key: 'createdBy',
    header: 'Created by',
    className: 'hidden lg:table-cell',
    render: (c) => c.createdBy?.name ?? '—',
  },
];

export default function CampaignsPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [params, setParams] = useQueryParams();
  const [creating, setCreating] = useState(false);
  const canCreate = canCreateCampaigns(user.role);
  const query = useCampaigns({ page: Number(params.page) || 1, limit: 20, status: params.status });

  return (
    <>
      <PageHeader
        title="Campaigns"
        description="Target groups of companies and follow their enquiries and conversions."
      />
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <FilterBar
          filters={FILTERS}
          values={params}
          onChange={(name, value) => setParams({ [name]: value })}
          onReset={() => setParams({ status: '' })}
        />
        {canCreate && (
          <Button onClick={() => setCreating(true)} className="mb-4 shrink-0">
            + New campaign
          </Button>
        )}
      </div>
      <DataTable
        caption="Campaigns"
        columns={columns}
        rows={query.data?.items}
        isLoading={query.isPending}
        error={query.error}
        onRetry={query.refetch}
        emptyTitle={
          params.status ? `No ${params.status.toLowerCase()} campaigns` : 'No campaigns yet'
        }
        emptyMessage={
          canCreate && !params.status ? 'Create one to start targeting companies.' : undefined
        }
      />
      {query.data && (
        <Pagination {...query.data.meta} onPageChange={(page) => setParams({ page })} />
      )}
      {canCreate && (
        <CampaignFormModal
          open={creating}
          campaign={null}
          onClose={() => setCreating(false)}
          onSaved={(campaign) => navigate(`/campaigns/${campaign._id}?tab=audience`)}
        />
      )}
    </>
  );
}
