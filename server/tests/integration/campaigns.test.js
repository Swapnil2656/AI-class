import request from 'supertest';
import { createApp } from '../../src/app.js';
import { Campaign, CampaignAccount, Company, Lead } from '../../src/models/index.js';
import { useTestDatabase } from '../helpers/db.js';
import { bearer, createUserWithToken } from '../helpers/auth.js';
import { companyData, objectId } from '../helpers/factories.js';

useTestDatabase();
const app = createApp();

let admin;
let manager;
let rep;
let marketing;
let otherMarketing;
let medium;
let large;
let lowIntent;

const SPEC_BODY = {
  name: 'Jewellery India push',
  description: 'Spec Module 6 example',
  targetIndustries: ['Jewellery'],
  targetLocations: ['India'],
  targetSizes: ['Medium', 'Large'],
  minIntentScore: 60,
  startDate: '2026-12-01',
  endDate: '2026-12-31',
  status: 'Active',
  targetConversions: 2,
};

const api = (method, url, who, body) => {
  const req = request(app)[method](`/api/campaigns${url}`).set(bearer(who.token));
  return body === undefined ? req : req.send(body);
};
const createSpecCampaign = (who = marketing) => api('post', '', who, SPEC_BODY);

beforeEach(async () => {
  admin = await createUserWithToken('admin');
  manager = await createUserWithToken('sales_manager');
  rep = await createUserWithToken('sales_rep');
  marketing = await createUserWithToken('marketing_manager');
  otherMarketing = await createUserWithToken('marketing_manager');
  const jewels = { industry: 'Jewellery', location: 'India' };
  [medium, large, lowIntent] = await Company.create([
    companyData({ ...jewels, name: 'Medium Jewels', website: 'm.example', intentScore: 70 }),
    companyData({
      ...jewels,
      name: 'Large Jewels',
      website: 'l.example',
      employeeCount: 500,
      intentScore: 90,
    }),
    companyData({ ...jewels, name: 'Cold Jewels', website: 'c.example', intentScore: 20 }),
  ]);
});

describe('create and read', () => {
  it('lets a Marketing Manager create the Spec example campaign', async () => {
    const res = await createSpecCampaign();
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({
      name: 'Jewellery India push',
      targetSizes: ['Medium', 'Large'],
      minIntentScore: 60,
      startDate: '2026-12-01T00:00:00.000Z',
      endDate: '2026-12-31T00:00:00.000Z',
      status: 'Active',
      createdBy: { name: marketing.user.name },
    });
  });

  it('defaults to Draft with no criteria and no target', async () => {
    const res = await api('post', '', admin, {
      name: 'Minimal',
      startDate: '2026-12-01',
      endDate: '2026-12-01',
    });
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({
      status: 'Draft',
      targetIndustries: [],
      minIntentScore: 0,
      targetConversions: null,
    });
  });

  it.each([
    [{ ...SPEC_BODY, endDate: '2026-11-30' }, 'endDate'],
    [{ ...SPEC_BODY, startDate: '1 Dec 2026' }, 'startDate'],
    [{ ...SPEC_BODY, targetSizes: ['Huge'] }, 'targetSizes.0'],
    [{ ...SPEC_BODY, minIntentScore: 101 }, 'minIntentScore'],
    [{ ...SPEC_BODY, targetConversions: 0 }, 'targetConversions'],
    [{ ...SPEC_BODY, createdBy: objectId().toString() }, 'createdBy'],
    [{ ...SPEC_BODY, name: undefined }, 'name'],
  ])('rejects an invalid body (%#)', async (body, field) => {
    const res = await api('post', '', marketing, body);
    expect(res.status).toBe(400);
    expect(res.body.error.details.map((d) => d.field)).toContain(field);
  });

  it('drops repeated criteria values', async () => {
    const res = await api('post', '', marketing, {
      ...SPEC_BODY,
      targetIndustries: ['Jewellery', 'Jewellery', ' Jewellery '],
    });
    expect(res.body.data.targetIndustries).toEqual(['Jewellery']);
  });

  it('lists campaigns with targeted counts, filters by status and hides archived ones', async () => {
    const spec = (await createSpecCampaign()).body.data;
    await api('post', '', admin, {
      name: 'Draft one',
      startDate: '2026-01-01',
      endDate: '2026-02-01',
    });
    await api('post', `/${spec._id}/accounts`, marketing, { companyIds: [medium._id, large._id] });
    const archived = (
      await api('post', '', admin, { name: 'Old', startDate: '2025-01-01', endDate: '2025-02-01' })
    ).body.data;
    await api('delete', `/${archived._id}`, admin);

    const res = await api('get', '?page=1&limit=10', manager);
    expect(res.status).toBe(200);
    expect(res.body.data.map((c) => c.name)).toEqual(['Jewellery India push', 'Draft one']);
    expect(res.body.data[0].targetedCompanies).toBe(2);
    expect(res.body.meta.total).toBe(2);

    const active = await api('get', '?status=Active', marketing);
    expect(active.body.data.map((c) => c.name)).toEqual(['Jewellery India push']);
    expect((await api('get', '?status=Paused', marketing)).status).toBe(400);
  });

  it('returns details with analytics and whether the user may edit', async () => {
    const { _id } = (await createSpecCampaign()).body.data;
    await api('post', `/${_id}/accounts`, marketing, { companyIds: [medium._id, large._id] });
    await Lead.create({
      title: 'Deal',
      company: medium._id,
      estimatedValue: 100,
      status: 'Converted',
      convertedAt: new Date('2026-12-05T10:00:00Z'),
    });

    const mine = await api('get', `/${_id}`, marketing);
    expect(mine.status).toBe(200);
    expect(mine.body.data.canEdit).toBe(true);
    expect(mine.body.data.analytics).toMatchObject({
      targetedCompanies: 2,
      convertedLeads: 1,
      companiesConverted: 1,
      conversionRate: 50,
      targetConversions: 2,
      targetReached: false,
    });
    expect((await api('get', `/${_id}`, otherMarketing)).body.data.canEdit).toBe(false);
    expect((await api('get', `/${_id}`, manager)).body.data.canEdit).toBe(false);
    expect((await api('get', `/${_id}`, admin)).body.data.canEdit).toBe(true);
    expect((await api('get', `/${objectId()}`, admin)).status).toBe(404);
    expect((await api('get', '/not-an-id', admin)).status).toBe(400);
  });
});

describe('roles and ownership', () => {
  it('gives a Sales Rep 403 on every campaign route', async () => {
    const { _id } = (await createSpecCampaign()).body.data;
    const calls = [
      ['get', ''],
      ['post', '', SPEC_BODY],
      ['get', `/${_id}`],
      ['put', `/${_id}`, { name: 'Renamed' }],
      ['delete', `/${_id}`],
      ['get', `/${_id}/matching-companies`],
      ['get', `/${_id}/accounts`],
      ['post', `/${_id}/accounts`, { companyIds: [medium._id] }],
      ['delete', `/${_id}/accounts/${medium._id}`],
    ];
    for (const [method, url, body] of calls) {
      expect([method, url, (await api(method, url, rep, body)).status]).toEqual([method, url, 403]);
    }
  });

  it('lets a Sales Manager read but not change campaigns', async () => {
    const { _id } = (await createSpecCampaign()).body.data;
    expect((await api('get', `/${_id}/accounts`, manager)).status).toBe(200);
    for (const [method, url, body] of [
      ['post', '', SPEC_BODY],
      ['put', `/${_id}`, { name: 'Renamed' }],
      ['delete', `/${_id}`],
      ['get', `/${_id}/matching-companies`],
      ['post', `/${_id}/accounts`, { companyIds: [medium._id] }],
    ]) {
      expect((await api(method, url, manager, body)).status).toBe(403);
    }
  });

  it('lets only the creator or an Admin change a campaign or its audience', async () => {
    const { _id } = (await createSpecCampaign()).body.data;
    for (const [method, url, body] of [
      ['put', `/${_id}`, { name: 'Hijacked' }],
      ['delete', `/${_id}`],
      ['post', `/${_id}/accounts`, { companyIds: [medium._id] }],
      ['delete', `/${_id}/accounts/${medium._id}`],
    ]) {
      const res = await api(method, url, otherMarketing, body);
      expect(res.status).toBe(403);
      expect(res.body.error.message).toMatch(/creator or an Admin/);
    }
    // Another Marketing Manager may still preview the audience.
    expect((await api('get', `/${_id}/matching-companies`, otherMarketing)).status).toBe(200);

    expect((await api('put', `/${_id}`, admin, { status: 'Completed' })).body.data.status).toBe(
      'Completed',
    );
    const own = await api('put', `/${_id}`, marketing, {
      name: 'Renamed',
      targetConversions: null,
    });
    expect(own.status).toBe(200);
    expect(own.body.data).toMatchObject({ name: 'Renamed', targetConversions: null });
  });

  it('checks the date order against the stored dates on update', async () => {
    const { _id } = (await createSpecCampaign()).body.data;
    const res = await api('put', `/${_id}`, marketing, { endDate: '2026-11-01' });
    expect(res.status).toBe(400);
    expect(res.body.error.details.map((d) => d.field)).toContain('endDate');
    expect((await api('put', `/${_id}`, marketing, {})).status).toBe(400);
  });

  it('archives instead of deleting, keeping the accounts', async () => {
    const { _id } = (await createSpecCampaign()).body.data;
    await api('post', `/${_id}/accounts`, marketing, { companyIds: [medium._id] });
    expect((await api('delete', `/${_id}`, marketing)).status).toBe(200);
    expect(await Campaign.findById(_id)).toMatchObject({ isArchived: true });
    expect(await CampaignAccount.countDocuments({ campaign: _id })).toBe(1);
    expect((await api('get', `/${_id}`, admin)).status).toBe(404);
  });
});

describe('audience', () => {
  it('previews matching companies, adds them once and removes one', async () => {
    const { _id } = (await createSpecCampaign()).body.data;

    const preview = await api('get', `/${_id}/matching-companies`, marketing);
    expect(preview.status).toBe(200);
    expect(preview.body.data.map((c) => c.name)).toEqual(['Large Jewels', 'Medium Jewels']);
    expect(preview.body.data[0]).toMatchObject({ size: 'Large', alreadyAdded: false });

    const ids = [large._id.toString(), medium._id.toString()];
    const add = await api('post', `/${_id}/accounts`, marketing, { companyIds: [...ids, ids[0]] });
    expect(add.status).toBe(200);
    expect(add.body.data).toEqual({ added: 2, alreadyAdded: 0 });
    const again = await api('post', `/${_id}/accounts`, marketing, { companyIds: ids });
    expect(again.body.data).toEqual({ added: 0, alreadyAdded: 2 });
    expect(await CampaignAccount.countDocuments({ campaign: _id })).toBe(2);

    const flagged = await api('get', `/${_id}/matching-companies`, marketing);
    expect(flagged.body.data.every((c) => c.alreadyAdded)).toBe(true);

    const accounts = await api('get', `/${_id}/accounts`, manager);
    expect(accounts.body.data.map((a) => a.company.name).sort()).toEqual([
      'Large Jewels',
      'Medium Jewels',
    ]);
    expect(accounts.body.meta.total).toBe(2);

    expect((await api('delete', `/${_id}/accounts/${large._id}`, marketing)).status).toBe(200);
    expect((await api('delete', `/${_id}/accounts/${large._id}`, marketing)).status).toBe(404);
    expect(await CampaignAccount.countDocuments({ campaign: _id })).toBe(1);
  });

  it('can add a company outside the criteria by hand', async () => {
    const { _id } = (await createSpecCampaign()).body.data;
    const res = await api('post', `/${_id}/accounts`, marketing, { companyIds: [lowIntent._id] });
    expect(res.body.data.added).toBe(1);
  });

  it.each([
    [{ companyIds: [] }, 'companyIds'],
    [{ companyIds: ['nope'] }, 'companyIds.0'],
    [{}, 'companyIds'],
    [{ companyIds: [objectId().toString()] }, 'companyIds'],
  ])('rejects a bad account request (%#)', async (body, field) => {
    const { _id } = (await createSpecCampaign()).body.data;
    const res = await api('post', `/${_id}/accounts`, marketing, body);
    expect(res.status).toBe(400);
    expect(res.body.error.details.map((d) => d.field)).toContain(field);
  });

  it('answers 404 for the audience of a missing campaign', async () => {
    expect((await api('get', `/${objectId()}/matching-companies`, admin)).status).toBe(404);
    expect((await api('get', `/${objectId()}/accounts`, admin)).status).toBe(404);
  });
});

it('requires a token', async () => {
  expect((await request(app).get('/api/campaigns')).status).toBe(401);
});
