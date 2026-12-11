import { Badge } from '../../../components/ui/Badge.jsx';
import { LEAD_STATUS_TONES } from '../../../constants/leads.js';

export function LeadStatusBadge({ status }) {
  return <Badge tone={LEAD_STATUS_TONES[status]}>{status}</Badge>;
}
