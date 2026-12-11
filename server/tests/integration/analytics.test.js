import request from 'supertest';
import { createApp } from '../../src/app.js';
import { Campaign, CampaignAccount, Company, Contact, Lead } from '../../src/models/index.js';
import { getDashboard, TOP_INDUSTRIES } from '../../src/services/analytics.service.js';
import { useTestDatabase } from '../helpers/db.js';
import { bearer, createUserWithToken } from '../helpers/auth.js';
import { companyData } from '../helpers/factories.js';

useTestDatabase();
const app = createApp();

const DAY = 24 * 60 * 60 * 1000;
const daysFromNow = (days) => new Date(Date.now() + days * DAY);

let admin;
let manager;
let repA; // manager's team
let repB; // manager's team
let otherManager;
let repC; // otherManager's team
let marketing;
let c1;
let c2;
let c3;
let c4;

const dashboard = (who) => request(app).get('/api/analytics/dashboard').set(bearer(who.token));

/** Sets a lead's createdAt directly: Mongoose timestamps would otherwise overwrite it. */
const backdate = (title, iso) =>
  Lead.collection.updateOne({ title }, { $set: { createdAt: new Date(iso) } });

/*
 * Fixture, with every expected number worked out by hand below.
 *
 * Companies (archived c5 is excluded everywhere):
 *   c1 Jewellery, repA, High 80   c2 Jewellery, repA, Low 10
 *   c3 Retail,    repB, High 90   c4 Textiles,  repC, Medium 50
 *   c5 Retail,    repA, High 95, archived
 * Contacts: c1 ×2, c2 ×1, c3 ×1, c4 ×1
 *
 * Leads (status, value):
 *   repA: L1 New 100, L2 Converted 500, L3 Lost 300, L4 Proposal 200
 *   repB: L5 Converted 1000, L6 Qualified 400
 *   unassigned: L7 New 50 (on c3)
 *   repC: L8 Negotiation 700, L9 Converted 250
 *
 * Campaigns: Spring (Active, now, c1 + c3), Winter (Completed, last year, c4),
 *            Draft (not shown), Old (Active but archived: not shown).
 */
beforeEach(async () => {
  admin = await createUserWithToken('admin');
  manager = await createUserWithToken('sales_manager', { name: 'Meera Manager' });
  const team = { manager: manager.user._id };
  repA = await createUserWithToken('sales_rep', { ...team, name: 'Asha Rep' });
  repB = await createUserWithToken('sales_rep', { ...team, name: 'Bala Rep' });
  // Dev has no leads; the inactive rep has none either and is never shown.
  await createUserWithToken('sales_rep', { ...team, name: 'Dev Rep' });
  await createUserWithToken('sales_rep', { ...team, isActive: false });
  otherManager = await createUserWithToken('sales_manager');
  repC = await createUserWithToken('sales_rep', {
    manager: otherManager.user._id,
    name: 'Chitra Rep',
  });
  marketing = await createUserWithToken('marketing_manager');

  [c1, c2, c3, c4] = await Company.create([
    companyData({
      name: 'C1 Gems',
      website: 'c1.example',
      industry: 'Jewellery',
      assignedTo: repA.user._id,
      intentScore: 80,
      intentLevel: 'High',
    }),
    companyData({
      name: 'C2 Gold',
      website: 'c2.example',
      industry: 'Jewellery',
      assignedTo: repA.user._id,
      intentScore: 10,
      intentLevel: 'Low',
    }),
    companyData({
      name: 'C3 Mart',
      website: 'c3.example',
      industry: 'Retail',
      assignedTo: repB.user._id,
      intentScore: 90,
      intentLevel: 'High',
    }),
    companyData({
      name: 'C4 Looms',
      website: 'c4.example',
      industry: 'Textiles',
      assignedTo: repC.user._id,
      intentScore: 50,
      intentLevel: 'Medium',
    }),
    companyData({
      name: 'C5 Closed',
      website: 'c5.example',
      industry: 'Retail',
      assignedTo: repA.user._id,
      intentScore: 95,
      intentLevel: 'High',
      isArchived: true,
    }),
  ]);

  const contact = (company, n) => ({
    firstName: 'Contact',
    lastName: `${n}`,
    email: `contact${n}@example.com`,
    company: company._id,
  });
  await Contact.create([
    contact(c1, 1),
    contact(c1, 2),
    contact(c2, 3),
    contact(c3, 4),
    contact(c4, 5),
  ]);

  const lead = (company, assignee, status, estimatedValue, n) => ({
    title: `L${n}`,
    company: company._id,
    assignedTo: assignee?.user._id ?? null,
    status,
    estimatedValue,
  });
  await Lead.create([
    lead(c1, repA, 'New', 100, 1),
    lead(c1, repA, 'Converted', 500, 2),
    lead(c2, repA, 'Lost', 300, 3),
    lead(c2, repA, 'Proposal', 200, 4),
    lead(c3, repB, 'Converted', 1000, 5),
    lead(c3, repB, 'Qualified', 400, 6),
    lead(c3, null, 'New', 50, 7),
    lead(c4, repC, 'Negotiation', 700, 8),
    lead(c4, repC, 'Converted', 250, 9),
  ]);

  const createdBy = marketing.user._id;
  const [spring, winter] = await Campaign.create([
    {
      name: 'Spring',
      status: 'Active',
      startDate: daysFromNow(-10),
      endDate: daysFromNow(20),
      targetConversions: 2,
      createdBy,
    },
    {
      name: 'Winter',
      status: 'Completed',
      startDate: daysFromNow(-400),
      endDate: daysFromNow(-370),
      createdBy,
    },
    {
      name: 'Draft',
      status: 'Draft',
      startDate: daysFromNow(5),
      endDate: daysFromNow(30),
      createdBy,
    },
    {
      name: 'Old',
      status: 'Active',
      startDate: daysFromNow(-5),
      endDate: daysFromNow(5),
      isArchived: true,
      createdBy,
    },
  ]);
  await CampaignAccount.create([
    { campaign: spring._id, company: c1._id, addedBy: createdBy },
    { campaign: spring._id, company: c3._id, addedBy: createdBy },
    { campaign: winter._id, company: c4._id, addedBy: createdBy },
  ]);
});

const statusCounts = (res) =>
  Object.fromEntries(res.body.data.charts.leadsByStatus.map((s) => [s.status, s.count]));

describe('GET /api/analytics/dashboard', () => {
  it('requires authentication', async () => {
    const res = await request(app).get('/api/analytics/dashboard');
    expect(res.status).toBe(401);
  });

  it('gives an Admin every metric over all records (DASH-01-04)', async () => {
    const res = await dashboard(admin);
    expect(res.status).toBe(200);
    expect(res.body.data.role).toBe('admin');
    expect(res.body.data.metrics).toEqual({
      totalCompanies: 4,
      totalContacts: 5,
      totalLeads: 9,
      highIntentAccounts: 2,
      activeCampaigns: 1,
      convertedLeads: 3,
      // A-03: 3 ÷ 9 × 100, one decimal place.
      conversionRate: 33.3,
      // A-06: open leads only: 100 + 200 + 400 + 50 + 700.
      revenuePipeline: 1450,
    });
  });

  it('lists all seven lead statuses, zeros included (DASH-05)', async () => {
    const res = await dashboard(admin);
    expect(res.body.data.charts.leadsByStatus.map((s) => s.status)).toEqual([
      'New',
      'Contacted',
      'Qualified',
      'Proposal',
      'Negotiation',
      'Converted',
      'Lost',
    ]);
    expect(statusCounts(res)).toEqual({
      New: 2,
      Contacted: 0,
      Qualified: 1,
      Proposal: 1,
      Negotiation: 1,
      Converted: 3,
      Lost: 1,
    });
  });

  it('charts companies by industry and the top high-intent companies (DASH-05, DASH-06)', async () => {
    const { charts } = (await dashboard(admin)).body.data;
    expect(charts.companiesByIndustry).toEqual([
      { industry: 'Jewellery', count: 2 },
      { industry: 'Retail', count: 1 },
      { industry: 'Textiles', count: 1 },
    ]);
    expect(charts.highIntentCompanies.map((c) => [c.name, c.intentScore])).toEqual([
      ['C3 Mart', 90],
      ['C1 Gems', 80],
    ]);
  });

  it('shows the latest Active and Completed campaigns with their numbers (DASH-06)', async () => {
    const { charts } = (await dashboard(admin)).body.data;
    expect(charts.campaignPerformance).toEqual([
      {
        _id: expect.any(String),
        name: 'Spring',
        status: 'Active',
        targetedCompanies: 2,
        enquiries: 0,
        // L2 (c1) and L5 (c3) converted inside the campaign dates; both companies converted.
        convertedLeads: 2,
        conversionRate: 100,
        targetConversions: 2,
      },
      {
        _id: expect.any(String),
        name: 'Winter',
        status: 'Completed',
        targetedCompanies: 1,
        enquiries: 0,
        convertedLeads: 0,
        conversionRate: 0,
        targetConversions: null,
      },
    ]);
  });

  it('compares every rep for an Admin (DASH-06)', async () => {
    const { charts } = (await dashboard(admin)).body.data;
    // All have one conversion, so open pipeline value decides; Dev has no leads; the inactive
    // rep without leads is left out.
    expect(charts.repPerformance.map(({ _id, ...rest }) => rest)).toEqual([
      {
        name: 'Chitra Rep',
        totalLeads: 2,
        convertedLeads: 1,
        pipelineValue: 700,
        conversionRate: 50,
      },
      {
        name: 'Bala Rep',
        totalLeads: 2,
        convertedLeads: 1,
        pipelineValue: 400,
        conversionRate: 50,
      },
      {
        name: 'Asha Rep',
        totalLeads: 4,
        convertedLeads: 1,
        pipelineValue: 300,
        conversionRate: 25,
      },
      { name: 'Dev Rep', totalLeads: 0, convertedLeads: 0, pipelineValue: 0, conversionRate: 0 },
    ]);
  });

  it("limits a Sales Manager's sales numbers to the team and unassigned leads (DASH-09)", async () => {
    const res = await dashboard(manager);
    const { metrics, charts } = res.body.data;
    expect(metrics).toMatchObject({
      totalCompanies: 4,
      totalLeads: 7,
      convertedLeads: 2,
      conversionRate: 28.6,
      revenuePipeline: 750,
      activeCampaigns: 1,
    });
    expect(statusCounts(res)).toMatchObject({ New: 2, Converted: 2, Negotiation: 0 });
    expect(charts.repPerformance.map((r) => r.name)).toEqual(['Bala Rep', 'Asha Rep', 'Dev Rep']);
  });

  it("counts only a Sales Rep's own records and leaves out team widgets (DASH-09)", async () => {
    const res = await dashboard(repA);
    const { metrics, charts } = res.body.data;
    expect(metrics).toEqual({
      totalCompanies: 2,
      totalContacts: 3,
      highIntentAccounts: 1,
      totalLeads: 4,
      convertedLeads: 1,
      conversionRate: 25,
      revenuePipeline: 300,
    });
    expect(statusCounts(res)).toEqual({
      New: 1,
      Contacted: 0,
      Qualified: 0,
      Proposal: 1,
      Negotiation: 0,
      Converted: 1,
      Lost: 1,
    });
    expect(charts.companiesByIndustry).toEqual([{ industry: 'Jewellery', count: 2 }]);
    expect(charts.highIntentCompanies.map((c) => c.name)).toEqual(['C1 Gems']);
    expect(Object.keys(charts).sort()).toEqual([
      'companiesByIndustry',
      'highIntentCompanies',
      'leadsByStatus',
      'monthlyLeads',
    ]);
  });

  it('gives a Marketing Manager company, intent and campaign widgets only', async () => {
    const { metrics, charts } = (await dashboard(marketing)).body.data;
    expect(metrics).toEqual({
      totalCompanies: 4,
      totalContacts: 5,
      highIntentAccounts: 2,
      activeCampaigns: 1,
    });
    expect(Object.keys(charts).sort()).toEqual([
      'campaignPerformance',
      'companiesByIndustry',
      'highIntentCompanies',
    ]);
  });

  it('changes when a lead is created or converted (DASH-08)', async () => {
    const before = (await dashboard(repA)).body.data.metrics;

    const created = await request(app)
      .post('/api/leads')
      .set(bearer(repA.token))
      .send({ title: 'New ring line', company: c1._id.toString(), estimatedValue: 900 });
    expect(created.status).toBe(201);
    const afterCreate = (await dashboard(repA)).body.data.metrics;
    expect(afterCreate).toMatchObject({
      totalLeads: before.totalLeads + 1,
      revenuePipeline: before.revenuePipeline + 900,
    });

    const converted = await request(app)
      .put(`/api/leads/${created.body.data._id}`)
      .set(bearer(repA.token))
      .send({ status: 'Converted' });
    expect(converted.status).toBe(200);
    const afterConvert = (await dashboard(repA)).body.data.metrics;
    expect(afterConvert).toMatchObject({
      totalLeads: 5,
      convertedLeads: 2,
      conversionRate: 40,
      revenuePipeline: before.revenuePipeline,
    });
  });
});

describe('getDashboard — monthly lead generation (DASH-05)', () => {
  const now = new Date('2026-06-10T08:00:00Z');

  it('shows the last 12 months with 0 for months without leads', async () => {
    await Promise.all([
      backdate('L1', '2026-03-15T00:00:00Z'),
      backdate('L2', '2026-03-31T23:59:59Z'),
      backdate('L3', '2026-06-01T00:00:00Z'),
      // First moment of the window.
      backdate('L5', '2025-07-01T00:00:00Z'),
      // One second before the window: not shown.
      backdate('L8', '2025-06-30T23:59:59Z'),
      // After this fixed "now": not shown.
      ...['L4', 'L6', 'L7', 'L9'].map((title) => backdate(title, '2027-01-05T00:00:00Z')),
    ]);

    const { charts } = await getDashboard(admin.user, now);
    expect(charts.monthlyLeads).toEqual([
      { month: '2025-07', count: 1 },
      { month: '2025-08', count: 0 },
      { month: '2025-09', count: 0 },
      { month: '2025-10', count: 0 },
      { month: '2025-11', count: 0 },
      { month: '2025-12', count: 0 },
      { month: '2026-01', count: 0 },
      { month: '2026-02', count: 0 },
      { month: '2026-03', count: 2 },
      { month: '2026-04', count: 0 },
      { month: '2026-05', count: 0 },
      { month: '2026-06', count: 1 },
    ]);
  });

  it('folds industries past the top eight into Other', async () => {
    await Company.create(
      Array.from({ length: TOP_INDUSTRIES }, (_, i) =>
        companyData({ name: `Extra ${i}`, website: `extra${i}.example`, industry: `Zeta ${i}` }),
      ),
    );
    const { charts } = await getDashboard(admin.user, now);
    // Jewellery 2 first, then seven single-company industries in name order; the rest is Other.
    expect(charts.companiesByIndustry).toHaveLength(TOP_INDUSTRIES + 1);
    expect(charts.companiesByIndustry[0]).toEqual({ industry: 'Jewellery', count: 2 });
    expect(charts.companiesByIndustry.at(-1)).toEqual({ industry: 'Other', count: 3 });
  });
});
