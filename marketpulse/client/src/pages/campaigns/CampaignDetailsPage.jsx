import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { Button } from '../../components/ui/Button.jsx';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog.jsx';
import { ErrorState } from '../../components/ui/ErrorState.jsx';
import { Spinner } from '../../components/ui/Spinner.jsx';
import { Tabs } from '../../components/ui/Tabs.jsx';
import { CampaignAudience } from '../../features/campaigns/components/CampaignAudience.jsx';
import { CampaignFormModal } from '../../features/campaigns/components/CampaignFormModal.jsx';
import { CampaignKpis } from '../../features/campaigns/components/CampaignKpis.jsx';
import { CampaignStatusBadge } from '../../features/campaigns/components/CampaignStatusBadge.jsx';
import { CampaignTrendChart } from '../../features/campaigns/components/CampaignTrendChart.jsx';
import { useArchiveCampaign, useCampaign } from '../../features/campaigns/campaigns.hooks.js';
import { useQueryParams } from '../../hooks/useQueryParams.js';
import { useToast } from '../../hooks/useToast.js';
import { formatDate } from '../../utils/formatters.js';

const BackLink = () => (
  <Link to="/campaigns" className="text-sm text-slate-500 hover:text-slate-800">
    ← Campaigns
  </Link>
);

function TargetPanel({ campaign }) {
  const list = (values) => (values.length ? values.join(', ') : 'Any');
  const rows = [
    ['Industries', list(campaign.targetIndustries)],
    ['Locations', list(campaign.targetLocations)],
    ['Company sizes', list(campaign.targetSizes)],
    ['Minimum intent', campaign.minIntentScore > 0 ? `${campaign.minIntentScore}+` : 'Any'],
  ];
  return (
    <section
      aria-labelledby="campaign-target"
      className="rounded-lg bg-white p-4 ring-1 ring-slate-200"
    >
      <h2 id="campaign-target" className="mb-3 text-sm font-semibold text-slate-900">
        Target criteria
      </h2>
      <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2 lg:grid-cols-4">
        {rows.map(([label, value]) => (
          <div key={label}>
            <dt className="text-xs text-slate-500">{label}</dt>
            <dd className="text-sm text-slate-900">{value}</dd>
          </div>
        ))}
      </dl>
      {campaign.description && (
        <p className="mt-3 border-t border-slate-100 pt-3 text-sm text-slate-600">
          {campaign.description}
        </p>
      )}
    </section>
  );
}

export default function CampaignDetailsPage() {
  const { id } = useParams();
  const toast = useToast();
  const navigate = useNavigate();
  const [params, setParams] = useQueryParams({ tab: 'performance' });
  const [isEditing, setIsEditing] = useState(false);
  const [isArchiving, setIsArchiving] = useState(false);
  const query = useCampaign(id);
  const archive = useArchiveCampaign();

  if (query.isPending) {
    return (
      <div className="flex justify-center py-24">
        <Spinner className="size-8" label="Loading campaign" />
      </div>
    );
  }

  if (query.error) {
    const notFound = query.error.status === 404;
    return (
      <>
        <BackLink />
        <div className="mt-4 rounded-lg bg-white ring-1 ring-slate-200">
          <ErrorState
            title={notFound ? 'Campaign not found' : 'Something went wrong'}
            message={notFound ? 'It may have been archived.' : query.error.message}
            onRetry={notFound ? undefined : query.refetch}
          />
        </div>
      </>
    );
  }

  const campaign = query.data;

  const confirmArchive = async () => {
    try {
      await archive.mutateAsync(campaign._id);
      toast.success(`${campaign.name} has been archived`);
      navigate('/campaigns', { replace: true });
    } catch (error) {
      toast.error(error.message);
      setIsArchiving(false);
    }
  };

  const tabs = [
    {
      id: 'performance',
      label: 'Performance',
      content: <CampaignTrendChart trend={campaign.analytics.trend} />,
    },
    {
      id: 'audience',
      label: 'Audience',
      content: <CampaignAudience campaignId={campaign._id} canEdit={campaign.canEdit} />,
    },
  ];

  return (
    <>
      <BackLink />
      <div className="mt-2 mb-6 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-xl font-semibold break-words text-slate-900 sm:text-2xl">
            {campaign.name}
          </h1>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-slate-500">
            <CampaignStatusBadge status={campaign.status} />
            <span>
              {formatDate(campaign.startDate)} – {formatDate(campaign.endDate)}
            </span>
            {campaign.createdBy && <span>· by {campaign.createdBy.name}</span>}
          </div>
        </div>
        {campaign.canEdit && (
          <div className="flex shrink-0 gap-2">
            <Button variant="secondary" onClick={() => setIsEditing(true)}>
              Edit
            </Button>
            <Button variant="danger" onClick={() => setIsArchiving(true)}>
              Archive
            </Button>
          </div>
        )}
      </div>

      <CampaignKpis analytics={campaign.analytics} />
      <div className="mt-6">
        <TargetPanel campaign={campaign} />
      </div>

      <div className="mt-6 rounded-lg bg-white p-4 ring-1 ring-slate-200">
        <Tabs
          label="Campaign records"
          tabs={tabs}
          active={params.tab}
          onChange={(tab) => setParams({ tab }, { resetPage: false })}
        />
      </div>

      {campaign.canEdit && (
        <CampaignFormModal
          open={isEditing}
          campaign={campaign}
          onClose={() => setIsEditing(false)}
        />
      )}
      <ConfirmDialog
        open={isArchiving}
        title="Archive campaign?"
        message={`${campaign.name} will be hidden from the campaign list. Its companies are kept.`}
        confirmLabel="Archive"
        isLoading={archive.isPending}
        onConfirm={confirmArchive}
        onCancel={() => setIsArchiving(false)}
      />
    </>
  );
}
