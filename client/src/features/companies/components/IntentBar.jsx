import { INTENT_FILLS } from '../../../constants/companies.js';
import { IntentBadge } from './IntentBadge.jsx';

const MAX_SCORE = 100;

/**
 * Intent score as a short bar with the level badge, for ranked lists. The badge carries the
 * number and the level in text, so the bar is decorative.
 */
export function IntentBar({ score = 0, level = 'Low' }) {
  const width = Math.min(Math.max(score, 0), MAX_SCORE);
  return (
    <div className="flex min-w-36 items-center gap-2.5">
      <span aria-hidden="true" className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100">
        <span
          className={`block h-full rounded-full ${INTENT_FILLS[level] ?? INTENT_FILLS.Low}`}
          style={{ width: `${width}%` }}
        />
      </span>
      <IntentBadge score={score} level={level} />
    </div>
  );
}
