import { Badge } from '../../../components/ui/Badge.jsx';
import { TASK_STATUS_TONES } from '../../../constants/tasks.js';

export function TaskStatusBadge({ status }) {
  return <Badge tone={TASK_STATUS_TONES[status] ?? 'gray'}>{status}</Badge>;
}
