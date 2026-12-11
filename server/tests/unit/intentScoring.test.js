import { randomUUID } from 'node:crypto';
import { Activity, Company } from '../../src/models/index.js';
import {
  calculate,
  classify,
  recalculate,
  recalculateAll,
  scoreFromCounts,
  SCORING_EVENT_TYPES,
} from '../../src/services/intentScoring.service.js';
import { useTestDatabase } from '../helpers/db.js';
import { companyData, objectId } from '../helpers/factories.js';

useTestDatabase();

const ALL_FIVE = [
  'homepage_visit',
  'product_page_visit',
  'pricing_page_visit',
  'brochure_download',
  'contact_form_submission',
];

let company;
let minute = 0;

/** Stores events for `company` in one session; each a minute after the previous one. */
async function session(types, { sessionId = randomUUID(), target = company } = {}) {
  await Activity.create(
    types.map((eventType) => {
      minute += 1;
      return {
        eventId: randomUUID(),
        company: target?._id ?? null,
        visitorId: 'visitor-1',
        sessionId,
        eventType,
        occurredAt: new Date(Date.UTC(2026, 11, 1, 9, minute)),
      };
    }),
  );
  return sessionId;
}

beforeEach(async () => {
  minute = 0;
  company = await Company.create(companyData());
});

describe('classify', () => {
  it.each([
    [0, 'Low'],
    [39, 'Low'],
    [40, 'Medium'],
    [69, 'Medium'],
    [70, 'High'],
    [100, 'High'],
  ])('%i → %s', (score, level) => {
    expect(classify(score)).toBe(level);
  });
});

describe('scoreFromCounts', () => {
  it('uses the Spec weights and leaves out non-scoring page views', () => {
    expect(SCORING_EVENT_TYPES).not.toContain('page_view');
    const { breakdown, raw } = scoreFromCounts({
      homepage_visit: 1,
      product_page_visit: 1,
      pricing_page_visit: 1,
      brochure_download: 1,
      contact_form_submission: 1,
      repeat_visit: 1,
      page_view: 7,
    });
    expect(Object.fromEntries(Object.entries(breakdown).map(([t, b]) => [t, b.weight]))).toEqual({
      homepage_visit: 5,
      product_page_visit: 10,
      pricing_page_visit: 20,
      brochure_download: 15,
      contact_form_submission: 30,
      repeat_visit: 10,
    });
    expect(raw).toBe(90);
  });
});

describe('calculate', () => {
  it('scores the Spec example (five events in one session) 80, High', async () => {
    await session(ALL_FIVE);
    const result = await calculate(company._id);
    expect(result).toMatchObject({ score: 80, level: 'High', raw: 80 });
    expect(result.breakdown.pricing_page_visit).toEqual({ count: 1, weight: 20, points: 20 });
  });

  it('counts an event type once per session', async () => {
    const id = await session(['pricing_page_visit', 'pricing_page_visit']);
    await session(['pricing_page_visit', 'homepage_visit'], { sessionId: id });
    expect(await calculate(company._id)).toMatchObject({ score: 25, level: 'Low' });
  });

  it('sums sessions and caps the score at 100', async () => {
    await session(ALL_FIVE);
    await session(['repeat_visit', ...ALL_FIVE]);
    const result = await calculate(company._id);
    expect(result).toMatchObject({ score: 100, level: 'High', raw: 170 });
    expect(result.breakdown.repeat_visit).toEqual({ count: 1, weight: 10, points: 10 });
    expect(result.breakdown.homepage_visit).toEqual({ count: 2, weight: 5, points: 10 });
  });

  it("ignores page views, other companies' and unattributed events", async () => {
    const other = await Company.create(companyData({ website: 'other.example' }));
    await session(['page_view', 'page_view']);
    await session(['pricing_page_visit'], { target: other });
    await session(['pricing_page_visit'], { target: null });
    expect(await calculate(company._id)).toEqual({ score: 0, level: 'Low', raw: 0, breakdown: {} });
  });
});

describe('recalculate', () => {
  it('stores score, level, breakdown and lastActivityAt, and reports the previous level', async () => {
    await session([...ALL_FIVE, 'page_view']);
    const result = await recalculate(company._id);
    expect(result).toMatchObject({ previousLevel: 'Low', score: 80, level: 'High', updated: true });

    const stored = await Company.findById(company._id);
    expect(stored).toMatchObject({ intentScore: 80, intentLevel: 'High' });
    expect(stored.intentBreakdown).toEqual(result.breakdown);
    // The latest event of any type, page views included.
    expect(stored.lastActivityAt).toEqual(new Date(Date.UTC(2026, 11, 1, 9, 6)));
  });

  it('is idempotent', async () => {
    await session(ALL_FIVE);
    const first = await recalculate(company._id);
    const second = await recalculate(company._id);
    expect(second).toMatchObject({ previousLevel: 'High', updated: true });
    expect({ ...second, previousLevel: undefined }).toEqual({ ...first, previousLevel: undefined });
    expect((await Company.findById(company._id)).intentScore).toBe(80);
  });

  it('does not overwrite a result computed from newer activities', async () => {
    await session(['homepage_visit']);
    await Company.updateOne(
      { _id: company._id },
      { intentScore: 30, lastActivityAt: new Date(Date.UTC(2026, 11, 2)) },
    );
    const result = await recalculate(company._id);
    expect(result).toMatchObject({ score: 5, updated: false });
    expect((await Company.findById(company._id)).intentScore).toBe(30);
  });

  it('returns null for a company that does not exist', async () => {
    expect(await recalculate(objectId())).toBeNull();
  });
});

describe('recalculateAll', () => {
  it('rescores every company, including back to 0 without activities', async () => {
    const quiet = await Company.create(
      companyData({ website: 'quiet.example', intentScore: 50, intentLevel: 'Medium' }),
    );
    await session(ALL_FIVE);
    expect(await recalculateAll()).toBe(2);
    expect(await Company.findById(company._id)).toMatchObject({ intentScore: 80 });
    expect(await Company.findById(quiet._id)).toMatchObject({ intentScore: 0, intentLevel: 'Low' });
  });
});
