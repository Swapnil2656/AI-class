import { INTENT_STROKES } from '../../../constants/companies.js';
import { formatDate } from '../../../utils/formatters.js';
import { IntentBadge } from './IntentBadge.jsx';

const MAX_SCORE = 100;
const RADIUS = 56;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

const HEADLINES = {
  High: 'Ready for a sales conversation',
  Medium: 'Interest is building',
  Low: 'Early or no buying signals',
};

/** The score as a ring out of 100. */
export function IntentScoreRing({ score = 0, level = 'Low' }) {
  const value = Math.min(Math.max(score, 0), MAX_SCORE);
  return (
    <svg
      viewBox="0 0 132 132"
      className="size-32 shrink-0"
      role="img"
      aria-label={`Intent score ${value} out of ${MAX_SCORE}, ${level}`}
    >
      <circle cx="66" cy="66" r={RADIUS} fill="none" stroke="#eef1f5" strokeWidth="12" />
      <circle
        cx="66"
        cy="66"
        r={RADIUS}
        fill="none"
        stroke={INTENT_STROKES[level] ?? INTENT_STROKES.Low}
        strokeWidth="12"
        strokeLinecap="round"
        strokeDasharray={`${(value / MAX_SCORE) * CIRCUMFERENCE} ${CIRCUMFERENCE}`}
        transform="rotate(-90 66 66)"
      />
      <text
        x="66"
        y="70"
        textAnchor="middle"
        className="fill-slate-900 font-display text-[34px] font-bold"
      >
        {value}
      </text>
      <text x="66" y="92" textAnchor="middle" className="fill-slate-500 text-xs">
        of {MAX_SCORE}
      </text>
    </svg>
  );
}

/**
 * Company Details → the intent card: ring, level, a one-line reading and the raw points.
 * Every number comes from the server (Company.intentScore / intentBreakdown).
 */
export function IntentSummary({ company, onShowBreakdown }) {
  const { intentScore = 0, intentLevel = 'Low', intentBreakdown, lastActivityAt } = company;
  const rows = Object.values(intentBreakdown ?? {}).filter(
    (row) => row && typeof row.points === 'number',
  );
  const raw = rows.reduce((sum, row) => sum + row.points, 0);
  const sessions = rows.reduce((sum, row) => sum + (row.count ?? 0), 0);

  return (
    <section
      aria-labelledby="intent-summary"
      className="flex flex-wrap items-center gap-6 rounded-xl bg-white p-5 ring-1 ring-slate-200"
    >
      <IntentScoreRing score={intentScore} level={intentLevel} />
      <div className="min-w-0 flex-1 basis-64">
        <IntentBadge score={intentScore} level={intentLevel} />
        <h2 id="intent-summary" className="mt-2 text-lg font-semibold text-slate-900">
          {HEADLINES[intentLevel] ?? HEADLINES.Low}
        </h2>
        <p className="mt-1 text-sm leading-relaxed text-slate-600">
          {rows.length === 0
            ? 'No scored website activity yet. Visits, downloads and enquiries add points as they happen.'
            : `Signals add up to ${raw} points${raw > MAX_SCORE ? `, capped at ${MAX_SCORE}` : ''}. Last activity ${formatDate(lastActivityAt)}.`}
        </p>
        {rows.length > 0 && onShowBreakdown && (
          <button
            type="button"
            onClick={onShowBreakdown}
            className="mt-2 rounded text-sm font-medium text-brand-700 hover:underline focus-visible:outline-2 focus-visible:outline-brand-600"
          >
            See every point
          </button>
        )}
      </div>
      <dl className="flex gap-6">
        <div>
          <dt className="text-xs text-slate-500">Scored events</dt>
          <dd className="font-display text-2xl font-semibold text-slate-900 tabular-nums">
            {sessions}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-slate-500">Signal types</dt>
          <dd className="font-display text-2xl font-semibold text-slate-900 tabular-nums">
            {rows.length}
          </dd>
        </div>
      </dl>
    </section>
  );
}
