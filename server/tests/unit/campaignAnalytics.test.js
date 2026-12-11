import { randomUUID } from 'node:crypto';
import {
  Activity,
  Campaign,
  CampaignAccount,
  Company,
  Contact,
  Lead,
  User,
} from '../../src/models/index.js';
import {
  campaignWindow,
  checkTargetReached,
  getCampaignAnalytics,
  isTargetReached,
} from '../../src/services/campaignAnalytics.service.js';
import { useTestDatabase } from '../helpers/db.js';
import { companyData, userData } from '../helpers/factories.js';

useTestDatabase();

const at = (iso) => new Date(iso);
let campaign;
let a;
let b;
let c;
let outsider;

async function enquiry(company, iso, eventType = 'contact_form_submission') {
  await Activity.create({
    eventId: randomUUID(),
    company: company._id,
    visitorId: 'v',
    sessionId: randomUUID(),
    eventType,
    occurredAt: at(iso),
  });
}

async function lead(company, status, convertedAt) {
  await Lead.create({
    title: `${company.name} deal`,
    company: company._id,
    estimatedValue: 1000,
    status,
    convertedAt: convertedAt && at(convertedAt),
  });
}

async function contacts(company, count) {
  for (let i = 0; i < count; i += 1) {
    await Contact.create({
      firstName: 'Contact',
      lastName: `${i}`,
      email: `c${i}@${company.domain}`,
      company: company._id,
    });
  }
}

// Hand-calculated fixture. Window: 1–30 Nov 2026, the end date counting as a whole day.
beforeEach(async () => {
  const marketer = await User.create(userData({ role: 'marketing_manager' }));
  [a, b, c, outsider] = await Company.create(
    ['a', 'b', 'c', 'd'].map((x) => companyData({ name: `Co ${x}`, website: `${x}.example` })),
  );
  campaign = await Campaign.create({
    name: 'November push',
    startDate: at('2026-11-01'),
    endDate: at('2026-11-30'),
    targetConversions: 3,
    createdBy: marketer._id,
  });
  await CampaignAccount.create(
    [a, b, c].map((co) => ({ campaign: campaign._id, company: co._id, addedBy: marketer._id })),
  );

  await contacts(a, 2);
  await contacts(b, 1);
  await contacts(outsider, 3);

  await enquiry(a, '2026-11-05T10:00:00Z'); // counts
  await enquiry(a, '2026-11-30T23:00:00Z'); // counts: last day of the window
  await enquiry(a, '2026-11-06T10:00:00Z', 'pricing_page_visit'); // not an enquiry
  await enquiry(b, '2026-10-31T23:59:00Z'); // before the window
  await enquiry(c, '2026-12-01T00:00:00Z'); // after the window
  await enquiry(outsider, '2026-11-10T10:00:00Z'); // not in the campaign

  await lead(a, 'Converted', '2026-11-10T10:00:00Z'); // counts
  await lead(a, 'Converted', '2026-11-20T10:00:00Z'); // counts
  await lead(b, 'Converted', '2026-12-02T10:00:00Z'); // after the window
  await lead(c, 'Converted', '2026-11-15T10:00:00Z'); // counts
  await lead(c, 'Qualified'); // not converted
  await lead(outsider, 'Converted', '2026-11-12T10:00:00Z'); // not in the campaign
});

describe('getCampaignAnalytics', () => {
  it('matches the hand-calculated numbers and respects the date window', async () => {
    const result = await getCampaignAnalytics(campaign, at('2026-12-10T00:00:00Z'));
    expect(result).toMatchObject({
      targetedCompanies: 3,
      contactsTargeted: 3,
      enquiries: 2,
      convertedLeads: 3,
      companiesConverted: 2,
      conversionRate: 66.7, // 2 of 3 companies converted (A-05)
      targetConversions: 3,
      targetReached: true,
    });
  });

  it('gives a weekly trend from the campaign start (Monday weeks, UTC)', async () => {
    const { trend } = await getCampaignAnalytics(campaign, at('2026-12-10T00:00:00Z'));
    expect(trend.map((w) => w.week)).toEqual([
      '2026-10-26',
      '2026-11-02',
      '2026-11-09',
      '2026-11-16',
      '2026-11-23',
      '2026-11-30',
    ]);
    expect(trend.find((w) => w.week === '2026-11-02')).toEqual({
      week: '2026-11-02',
      enquiries: 1,
      conversions: 0,
    });
    // 10 Nov and Sunday 15 Nov fall in the week starting Monday 9 Nov.
    expect(trend.find((w) => w.week === '2026-11-09').conversions).toBe(2);
    expect(trend.find((w) => w.week === '2026-11-30').enquiries).toBe(1);
    expect(trend.reduce((sum, w) => sum + w.conversions, 0)).toBe(3);
  });

  it('stops the trend at today while the campaign runs, and has none before it starts', async () => {
    const running = await getCampaignAnalytics(campaign, at('2026-11-10T00:00:00Z'));
    expect(running.trend.at(-1).week).toBe('2026-11-09');
    const upcoming = await getCampaignAnalytics(campaign, at('2026-10-01T00:00:00Z'));
    expect(upcoming.trend).toEqual([]);
  });

  it('is all zeros for a campaign without companies', async () => {
    await CampaignAccount.deleteMany({});
    expect(await getCampaignAnalytics(campaign)).toMatchObject({
      targetedCompanies: 0,
      contactsTargeted: 0,
      enquiries: 0,
      convertedLeads: 0,
      conversionRate: 0,
      targetReached: false,
    });
  });
});

describe('target', () => {
  it('counts converted leads against targetConversions (Q-05)', async () => {
    expect(await checkTargetReached(campaign)).toBe(true);
    campaign.targetConversions = 4;
    expect(await checkTargetReached(campaign)).toBe(false);
    campaign.targetConversions = null;
    expect(await checkTargetReached(campaign)).toBe(false);
    expect(isTargetReached({ targetConversions: null }, 10)).toBe(false);
  });

  it('treats the end date as a whole day', () => {
    expect(campaignWindow(campaign)).toEqual({
      from: at('2026-11-01T00:00:00Z'),
      to: at('2026-12-01T00:00:00Z'),
    });
  });
});
