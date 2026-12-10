import { Badge } from '../../../components/ui/Badge.jsx';
import { CAMPAIGN_STATUS_TONES } from '../../../constants/campaigns.js';

export function CampaignStatusBadge({ status }) {
  return <Badge tone={CAMPAIGN_STATUS_TONES[status]}>{status}</Badge>;
}
