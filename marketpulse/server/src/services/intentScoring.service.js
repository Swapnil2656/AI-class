import mongoose from 'mongoose';
import { Activity, Company } from '../models/index.js';
import {
  EVENT_TYPES,
  INTENT_THRESHOLDS,
  MAX_INTENT_SCORE,
  SCORE_WEIGHTS,
} from '../utils/constants.js';
import { notify, salesManagerIds } from './notification.service.js';

// Intent scoring engine (Spec Module 5, architecture §3.3, ADR-09). Scores are always rebuilt from
// the stored activities — never incremented — so recalculating is idempotent and a retried event
// can never count twice. Task 14 (advanced scoring) may replace `calculate` only; keep its output.

const { trusted } = mongoose;

// Event types worth points, in display order (page_view is worth 0 — decisions.md Q-08).
export const SCORING_EVENT_TYPES = Object.freeze(
  Object.values(EVENT_TYPES).filter((type) => SCORE_WEIGHTS[type] > 0),
);

/** 0–39 Low, 40–69 Medium, 70–100 High (Spec Module 5). */
export function classify(score) {
  if (score >= INTENT_THRESHOLDS.HIGH_MIN) return 'High';
  if (score >= INTENT_THRESHOLDS.MEDIUM_MIN) return 'Medium';
  return 'Low';
}

/**
 * Turns "sessions per event type" into the score. Each event type counts once per session,
 * so refreshing the pricing page ten times in one visit is still +20.
 * @param {Record<string, number>} sessionCounts - e.g. { pricing_page_visit: 2 }
 * @returns {{ score, level, raw, breakdown: Record<string, { count, weight, points }> }}
 */
export function scoreFromCounts(sessionCounts) {
  const breakdown = {};
  let raw = 0;
  for (const type of SCORING_EVENT_TYPES) {
    const count = sessionCounts[type] ?? 0;
    if (count === 0) continue;
    const weight = SCORE_WEIGHTS[type];
    breakdown[type] = { count, weight, points: count * weight };
    raw += count * weight;
  }
  const score = Math.min(MAX_INTENT_SCORE, raw);
  return { score, level: classify(score), raw, breakdown };
}

/** One snapshot of a company's activities: sessions per scoring type, and the latest event. */
async function readActivities(companyId) {
  const [result] = await Activity.aggregate([
    { $match: { company: new mongoose.Types.ObjectId(String(companyId)) } },
    {
      $facet: {
        perSession: [
          { $match: { eventType: { $in: [...SCORING_EVENT_TYPES] } } },
          { $group: { _id: { sessionId: '$sessionId', eventType: '$eventType' } } },
          { $group: { _id: '$_id.eventType', count: { $sum: 1 } } },
        ],
        latest: [{ $group: { _id: null, at: { $max: '$occurredAt' } } }],
      },
    },
  ]);
  const sessionCounts = Object.fromEntries(result.perSession.map((row) => [row._id, row.count]));
  return { sessionCounts, lastActivityAt: result.latest[0]?.at ?? null };
}

/** Pure read: the company's score as its stored activities make it. No writes. */
export async function calculate(companyId) {
  const { sessionCounts } = await readActivities(companyId);
  return scoreFromCounts(sessionCounts);
}

/** high_intent_company → the assigned rep; if none, every Sales Manager (architecture §5.6). */
async function notifyHighIntent(company, score) {
  if (company.isArchived) return;
  await notify({
    recipients: company.assignedTo ? [company.assignedTo] : await salesManagerIds(),
    type: 'high_intent_company',
    title: 'High-intent company',
    message: `${company.name} reached an intent score of ${score}.`,
    entityType: 'company',
    entityId: company._id,
  });
}

/**
 * Recomputes and stores intentScore, intentLevel, intentBreakdown and lastActivityAt.
 *
 * A company's activities only ever grow, so a computation that saw fewer of them is out of date.
 * The write is skipped when the stored lastActivityAt is newer than this snapshot's, so two
 * events arriving together can never leave the older result behind.
 * @returns {Promise<null | { previousLevel, score, level, raw, breakdown, lastActivityAt, updated }>}
 *   null when the company does not exist. A change to High sends `high_intent_company` unless
 *   `notify: false`.
 */
export async function recalculate(companyId, { notify: notifyChange = true } = {}) {
  const { sessionCounts, lastActivityAt } = await readActivities(companyId);
  const result = scoreFromCounts(sessionCounts);

  const before = await Company.findOneAndUpdate(
    {
      _id: companyId,
      ...(lastActivityAt && { lastActivityAt: trusted({ $not: { $gt: lastActivityAt } }) }),
    },
    {
      intentScore: result.score,
      intentLevel: result.level,
      intentBreakdown: result.breakdown,
      lastActivityAt,
    },
    { projection: { intentLevel: 1, name: 1, assignedTo: 1, isArchived: 1 } },
  );
  if (before) {
    // findOneAndUpdate returns the old level atomically, so only one recalculation sees the
    // change to High: the notification is sent once per rise (Spec Module 8).
    if (notifyChange && result.level === 'High' && before.intentLevel !== 'High') {
      await notifyHighIntent(before, result.score);
    }
    return { previousLevel: before.intentLevel, ...result, lastActivityAt, updated: true };
  }

  const current = await Company.findById(companyId).select('intentLevel');
  if (!current) return null;
  // A newer recalculation already wrote; this one changed nothing.
  return { previousLevel: current.intentLevel, ...result, lastActivityAt, updated: false };
}

/**
 * Recalculates every company (used by the seed script). A rebuild, not new activity, so it sends
 * no notifications. Returns how many were updated.
 */
export async function recalculateAll() {
  const ids = await Company.distinct('_id');
  let updated = 0;
  for (const id of ids) {
    const result = await recalculate(id, { notify: false });
    if (result?.updated) updated += 1;
  }
  return updated;
}
