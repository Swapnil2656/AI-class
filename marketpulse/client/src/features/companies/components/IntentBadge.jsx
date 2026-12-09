import { Badge } from '../../../components/ui/Badge.jsx';
import { INTENT_TONES } from '../../../constants/companies.js';

/** Intent score with its level, e.g. "82 · High". */
export function IntentBadge({ score = 0, level = 'Low' }) {
  return (
    <Badge tone={INTENT_TONES[level]}>
      <span className="tabular-nums">{score}</span>
      <span aria-hidden="true">&nbsp;·&nbsp;</span>
      <span className="sr-only">, </span>
      {level}
    </Badge>
  );
}
