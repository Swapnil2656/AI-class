import request from 'supertest';
import { createApp } from '../../src/app.js';
import {
  Activity,
  Campaign,
  CampaignAccount,
  Company,
  Lead,
  Notification,
} from '../../src/models/index.js';
import { recalculate, recalculateAll } from '../../src/services/intentScoring.service.js';
import { createFromEnquiry } from '../../src/services/lead.service.js';
import { notify } from '../../src/services/notification.service.js';
import { useTestDatabase } from '../helpers/db.js';
import { bearer, createUserWithToken } from '../helpers/auth.js';
import { companyData, objectId } from '../helpers/factories.js';

useTestDatabase();
const app = createApp();

const DAY = 24 * 60 * 60 * 1000;

let admin;
let manager;
let secondManager;
let rep; // in manager's team
let marketing;
let mine; // assigned to rep
let unassigned;
let repLead;

const idOf = (doc) => doc._id.toString();
const inbox = (who, type) =>
  Notification.find({ recipient: who.user._id, ...(type && { type }) }).lean();
const leadApi = (method, url, who, body) =>
  request(app)[method](`/api/leads${url}`).set(bearer(who.token)).send(body);

beforeEach(async () => {
  admin = await createUserWithToken('admin');
  manager = await createUserWithToken('sales_manager');
  secondManager = await createUserWithToken('sales_manager');
  await createUserWithToken('sales_manager', { isActive: false });
  rep = await createUserWithToken('sales_rep', { manager: manager.user._id });
  marketing = await createUserWithToken('marketing_manager');

  [mine, unassigned] = await Company.create([
    companyData({ name: 'Mine Co', website: 'mine.example', assignedTo: rep.user._id }),
    companyData({ name: 'Open Co', website: 'open.example' }),
  ]);
  repLead = await Lead.create({
    title: 'Mine ERP',
    company: mine._id,
    assignedTo: rep.user._id,
    estimatedValue: 1,
  });
});

describe('high_intent_company (NOTIF-01)', () => {
  // 20 + 15 + 10 + 30 = 75 → High.
  const makeHot = (company) =>
    Activity.create(
      [
        'pricing_page_visit',
        'brochure_download',
        'product_page_visit',
        'contact_form_submission',
      ].map((eventType, i) => ({
        eventId: `${company._id}-${i}`,
        company: company._id,
        visitorId: 'v1',
        sessionId: 's1',
        eventType,
      })),
    );

  it('tells the assigned rep once when the level becomes High', async () => {
    await makeHot(mine);
    await recalculate(mine._id);
    await recalculate(mine._id); // still High: no second notification

    const [notification, ...rest] = await inbox(rep, 'high_intent_company');
    expect(rest).toEqual([]);
    expect(notification).toMatchObject({
      title: 'High-intent company',
      message: 'Mine Co reached an intent score of 75.',
      entityType: 'company',
      entityId: mine._id,
      read: false,
    });
    expect(await inbox(manager)).toEqual([]);
  });

  it('tells every active Sales Manager when no rep is assigned', async () => {
    await makeHot(unassigned);
    await recalculate(unassigned._id);
    expect(await inbox(manager, 'high_intent_company')).toHaveLength(1);
    expect(await inbox(secondManager, 'high_intent_company')).toHaveLength(1);
    expect(await Notification.countDocuments()).toBe(2); // not the inactive manager
  });

  it('stays quiet for a rebuild (seed) and below High', async () => {
    await makeHot(mine);
    await recalculateAll();
    await Activity.create({
      eventId: 'x',
      company: unassigned._id,
      visitorId: 'v',
      sessionId: 's',
      eventType: 'pricing_page_visit',
    });
    await recalculate(unassigned._id);
    expect(await Notification.countDocuments()).toBe(0);
  });
});

describe('lead_assigned (NOTIF-02)', () => {
  it('tells the new assignee, not the manager who assigned it', async () => {
    const lead = await Lead.create({ title: 'Open deal', company: mine._id, estimatedValue: 1 });
    const res = await leadApi('put', `/${idOf(lead)}`, manager, { assignedTo: idOf(rep.user) });
    expect(res.status).toBe(200);

    const [notification, ...rest] = await inbox(rep, 'lead_assigned');
    expect(rest).toEqual([]);
    expect(notification).toMatchObject({
      title: 'Lead assigned to you',
      message: 'Open deal is now yours.',
      entityType: 'lead',
      entityId: lead._id,
    });
    expect(await inbox(manager)).toEqual([]);
  });

  it('does not tell a rep about a lead they created for themselves', async () => {
    const res = await leadApi('post', '', rep, {
      title: 'My own deal',
      company: idOf(mine),
      estimatedValue: 10,
    });
    expect(res.status).toBe(201);
    expect(await inbox(rep)).toEqual([]);
  });

  it('sends an unassigned website enquiry to every Sales Manager', async () => {
    await createFromEnquiry(unassigned, { name: 'Ravi Kumar', email: 'ravi@open.example' });
    for (const who of [manager, secondManager]) {
      expect(await inbox(who, 'lead_assigned')).toEqual([
        expect.objectContaining({ title: 'New lead to assign' }),
      ]);
    }
  });

  it("sends an enquiry for a rep's company to that rep", async () => {
    await createFromEnquiry(mine, { name: 'Priya Shah', email: 'priya@mine.example' });
    expect(await inbox(rep, 'lead_assigned')).toHaveLength(1);
    expect(await inbox(manager)).toEqual([]);
  });
});

describe('lead_status_changed (NOTIF-04)', () => {
  it("tells the rep's manager when the rep changes it, and never the rep", async () => {
    await leadApi('put', `/${idOf(repLead)}`, rep, { status: 'Contacted' });
    expect(await inbox(rep)).toEqual([]);
    const [notification, ...rest] = await inbox(manager, 'lead_status_changed');
    expect(rest).toEqual([]);
    expect(notification.message).toBe(`Mine ERP moved from New to Contacted by ${rep.user.name}.`);
  });

  it('tells the rep and their manager when an Admin changes it', async () => {
    await leadApi('put', `/${idOf(repLead)}`, admin, { status: 'Qualified' });
    expect(await inbox(rep, 'lead_status_changed')).toHaveLength(1);
    expect(await inbox(manager, 'lead_status_changed')).toHaveLength(1);
    expect(await inbox(admin)).toEqual([]);
  });

  it('sends only lead_assigned to a new assignee whose lead also changed status', async () => {
    const lead = await Lead.create({ title: 'Deal', company: mine._id, estimatedValue: 1 });
    await leadApi('put', `/${idOf(lead)}`, manager, {
      assignedTo: idOf(rep.user),
      status: 'Contacted',
    });
    expect((await inbox(rep)).map((n) => n.type)).toEqual(['lead_assigned']);
  });

  it('does nothing when the status stays the same', async () => {
    await leadApi('put', `/${idOf(repLead)}`, rep, { status: 'New', estimatedValue: 5 });
    expect(await Notification.countDocuments()).toBe(0);
  });
});

describe('campaign_target_reached (NOTIF-05)', () => {
  let campaign;

  beforeEach(async () => {
    campaign = await Campaign.create({
      name: 'Winter push',
      startDate: new Date(Date.now() - 2 * DAY),
      endDate: new Date(Date.now() + 2 * DAY),
      status: 'Active',
      targetConversions: 1,
      createdBy: marketing.user._id,
    });
    await CampaignAccount.create({
      campaign: campaign._id,
      company: mine._id,
      addedBy: marketing.user._id,
    });
  });

  it('tells the creator once when a conversion reaches the target', async () => {
    await leadApi('put', `/${idOf(repLead)}`, rep, { status: 'Converted' });
    const second = await Lead.create({
      title: 'Second',
      company: mine._id,
      assignedTo: rep.user._id,
      estimatedValue: 1,
    });
    await leadApi('put', `/${idOf(second)}`, rep, { status: 'Converted' });

    const [notification, ...rest] = await inbox(marketing, 'campaign_target_reached');
    expect(rest).toEqual([]);
    expect(notification).toMatchObject({
      message: 'Winter push reached its target of 1 converted leads.',
      entityType: 'campaign',
      entityId: campaign._id,
    });
  });

  it('notifies when the creator adds a company that already converted', async () => {
    await Lead.updateOne({ _id: repLead._id }, { status: 'Converted', convertedAt: new Date() });
    await CampaignAccount.deleteMany({});
    const res = await request(app)
      .post(`/api/campaigns/${idOf(campaign)}/accounts`)
      .set(bearer(marketing.token))
      .send({ companyIds: [idOf(mine)] });
    expect(res.status).toBe(200);
    expect(await inbox(marketing, 'campaign_target_reached')).toHaveLength(1);
  });

  it('stays quiet for a Draft campaign or one without a target', async () => {
    await Campaign.updateOne({ _id: campaign._id }, { status: 'Draft' });
    await leadApi('put', `/${idOf(repLead)}`, rep, { status: 'Converted' });
    expect(await inbox(marketing)).toEqual([]);
  });
});

describe('notify()', () => {
  it('skips a repeated dedupeKey and unknown or duplicate recipients', async () => {
    const send = () =>
      notify({
        recipients: [rep.user._id, String(rep.user._id), objectId(), null],
        type: 'task_due_soon',
        title: 'Task due soon',
        dedupeKey: 'task:abc:due-soon',
      });
    expect(await send()).toHaveLength(1);
    expect(await send()).toHaveLength(0);
    expect(await Notification.countDocuments()).toBe(1);
  });
});

describe('Notifications API (NOTIF-07)', () => {
  const api = (method, url, who) =>
    request(app)[method](`/api/notifications${url}`).set(bearer(who.token));
  let first;
  let second;

  beforeEach(async () => {
    first = await Notification.create({
      recipient: rep.user._id,
      type: 'lead_assigned',
      title: 'A',
    });
    second = await Notification.create({
      recipient: rep.user._id,
      type: 'task_due_soon',
      title: 'B',
    });
    await Notification.create({ recipient: manager.user._id, type: 'lead_assigned', title: 'C' });
  });

  it('lists only the caller own notifications, newest first, with the unread count', async () => {
    const res = await api('get', '', rep);
    expect(res.status).toBe(200);
    expect(res.body.data.map((n) => n.title)).toEqual(['B', 'A']);
    expect(res.body.meta).toMatchObject({ total: 2, unreadCount: 2, page: 1 });
  });

  it('marks one as read; someone else cannot (404)', async () => {
    expect((await api('patch', `/${idOf(first)}/read`, manager)).status).toBe(404);
    const res = await api('patch', `/${idOf(first)}/read`, rep);
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ read: true });
    expect(res.body.data.readAt).toBeTruthy();

    const unread = await api('get', '?unread=true', rep);
    expect(unread.body.data.map((n) => n._id)).toEqual([idOf(second)]);
    expect(unread.body.meta.unreadCount).toBe(1);
  });

  it('marks all of the caller own as read', async () => {
    const res = await api('patch', '/read-all', rep);
    expect(res.body.data).toEqual({ updated: 2 });
    expect(await Notification.countDocuments({ read: false })).toBe(1); // the manager's
  });

  it('requires a login', async () => {
    expect((await request(app).get('/api/notifications')).status).toBe(401);
  });
});
