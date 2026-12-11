import { CampaignAccount, Company, User } from '../../src/models/index.js';
import {
  addAccounts,
  buildAudienceFilter,
  findMatchingCompanies,
  listAccounts,
  removeAccount,
} from '../../src/services/campaignTargeting.service.js';
import { useTestDatabase } from '../helpers/db.js';
import { companyData, objectId, userData } from '../helpers/factories.js';

useTestDatabase();

// Spec Module 6 example: Jewellery, India, intent ≥ 60, Medium or Large.
const SPEC_CAMPAIGN = {
  _id: objectId(),
  targetIndustries: ['Jewellery'],
  targetLocations: ['India'],
  targetSizes: ['Medium', 'Large'],
  minIntentScore: 60,
};

let marketer;
let co;

const company = (name, overrides) =>
  companyData({
    name,
    website: `${name.toLowerCase().replaceAll(' ', '-')}.example`,
    industry: 'Jewellery',
    location: 'India',
    employeeCount: 120, // Medium
    intentScore: 80,
    ...overrides,
  });

beforeEach(async () => {
  marketer = await User.create(userData({ role: 'marketing_manager' }));
  const list = await Company.create([
    company('Medium Match', { intentScore: 75 }),
    company('Large Match', { employeeCount: 400, intentScore: 60 }),
    company('Low Intent', { intentScore: 59 }),
    company('Too Small', { employeeCount: 20, intentScore: 90 }),
    company('Healthcare Co', { industry: 'Healthcare' }),
    company('Dubai Jewels', { location: 'Dubai' }),
    company('Archived Jewels', { isArchived: true }),
  ]);
  co = Object.fromEntries(list.map((c) => [c.name, c]));
});

describe('buildAudienceFilter', () => {
  it('skips empty criteria and a zero minimum score', () => {
    expect(
      buildAudienceFilter({
        targetIndustries: [],
        targetLocations: [],
        targetSizes: [],
        minIntentScore: 0,
      }),
    ).toEqual({ isArchived: false });
  });
});

describe('findMatchingCompanies', () => {
  it('returns only the companies matching the Spec example, highest intent first', async () => {
    const { companies, meta } = await findMatchingCompanies(SPEC_CAMPAIGN);
    expect(companies.map((c) => c.name)).toEqual(['Medium Match', 'Large Match']);
    expect(meta.total).toBe(2);
    expect(companies.every((c) => c.alreadyAdded === false)).toBe(true);
  });

  it('matches every non-archived company when there are no criteria', async () => {
    const { meta } = await findMatchingCompanies({ _id: objectId(), minIntentScore: 0 });
    expect(meta.total).toBe(6);
  });

  it('flags companies already in the campaign and paginates', async () => {
    await addAccounts(SPEC_CAMPAIGN, [co['Large Match']._id], marketer);
    const first = await findMatchingCompanies(SPEC_CAMPAIGN, { page: 1, limit: 1 });
    const second = await findMatchingCompanies(SPEC_CAMPAIGN, { page: 2, limit: 1 });
    expect(first.companies[0]).toMatchObject({ name: 'Medium Match', alreadyAdded: false });
    expect(second.companies[0]).toMatchObject({ name: 'Large Match', alreadyAdded: true });
    expect(first.meta).toMatchObject({ total: 2, totalPages: 2 });
  });
});

describe('campaign accounts', () => {
  it('adding the same company twice keeps one account', async () => {
    const ids = [co['Medium Match']._id, co['Large Match']._id];
    expect(await addAccounts(SPEC_CAMPAIGN, ids, marketer)).toEqual({
      added: 2,
      alreadyAdded: 0,
    });
    expect(await addAccounts(SPEC_CAMPAIGN, [ids[0]], marketer)).toEqual({
      added: 0,
      alreadyAdded: 1,
    });
    expect(await CampaignAccount.countDocuments({ campaign: SPEC_CAMPAIGN._id })).toBe(2);
  });

  it('keeps one account when the same company is added concurrently', async () => {
    const id = co['Medium Match']._id;
    await Promise.all([1, 2, 3].map(() => addAccounts(SPEC_CAMPAIGN, [id], marketer)));
    expect(await CampaignAccount.countDocuments({ campaign: SPEC_CAMPAIGN._id })).toBe(1);
  });

  it('rejects unknown and archived companies without adding any', async () => {
    for (const bad of [objectId(), co['Archived Jewels']._id]) {
      await expect(
        addAccounts(SPEC_CAMPAIGN, [co['Medium Match']._id, bad], marketer),
      ).rejects.toMatchObject({ status: 400 });
    }
    expect(await CampaignAccount.countDocuments()).toBe(0);
  });

  it('lists accounts newest first with company and who added it; removes one', async () => {
    await addAccounts(SPEC_CAMPAIGN, [co['Medium Match']._id], marketer);
    await addAccounts(SPEC_CAMPAIGN, [co['Large Match']._id], marketer);
    const { accounts, meta } = await listAccounts(SPEC_CAMPAIGN);
    expect(accounts.map((a) => a.company.name)).toEqual(['Large Match', 'Medium Match']);
    expect(accounts[0].addedBy.name).toBe(marketer.name);
    expect(accounts[0].createdAt).toBeInstanceOf(Date);
    expect(meta.total).toBe(2);

    await removeAccount(SPEC_CAMPAIGN, co['Large Match']._id);
    expect((await listAccounts(SPEC_CAMPAIGN)).meta.total).toBe(1);
    await expect(removeAccount(SPEC_CAMPAIGN, co['Large Match']._id)).rejects.toMatchObject({
      status: 404,
    });
  });
});
