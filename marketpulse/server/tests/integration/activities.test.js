import { randomUUID } from 'node:crypto';
import mongoose from 'mongoose';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import { Activity, Company, Contact, Lead } from '../../src/models/index.js';
import { bearer, createUserWithToken } from '../helpers/auth.js';
import { useTestDatabase } from '../helpers/db.js';
import { companyData } from '../helpers/factories.js';

useTestDatabase();
const { trusted } = mongoose;
const app = createApp();
const SITE_KEY = { 'X-Site-Key': 'test-site-key' }; // tests/setup/env.js

let admin;
let rep;
let otherRep;
let marketing;
let mine; // assigned to rep
let otherCo; // assigned to otherRep

const event = (overrides = {}) => ({
  eventId: randomUUID(),
  visitorId: overrides.visitorId ?? randomUUID(),
  sessionId: overrides.sessionId ?? randomUUID(),
  eventType: 'homepage_visit',
  page: '/index.html',
  ...overrides,
});
const send = (body, headers = SITE_KEY) =>
  request(app).post('/api/activities').set(headers).send(body);
const identify = (body) => request(app).post('/api/activities/identify').set(SITE_KEY).send(body);
const form = (overrides = {}) => ({
  name: 'Priya Shah',
  email: 'priya@mine.example',
  phone: '+91 98200 11111',
  companyName: 'Mine Co',
  message: 'Please share pricing for 3 stores.',
  ...overrides,
});
const fieldsOf = (res) => res.body.error.details.map((d) => d.field);

beforeEach(async () => {
  admin = await createUserWithToken('admin');
  rep = await createUserWithToken('sales_rep');
  otherRep = await createUserWithToken('sales_rep');
  marketing = await createUserWithToken('marketing_manager');
  [mine, otherCo] = await Company.create([
    companyData({ name: 'Mine Co', website: 'https://www.mine.example', assignedTo: rep.user._id }),
    companyData({ name: 'Other Co', website: 'other.example', assignedTo: otherRep.user._id }),
  ]);
});

describe('POST /api/activities — site key and validation', () => {
  it('rejects a missing or wrong site key with 401', async () => {
    expect((await send(event(), {})).status).toBe(401);
    const res = await send(event(), { 'X-Site-Key': 'nope' });
    expect(res.status).toBe(401);
    expect(await Activity.countDocuments()).toBe(0);
  });

  it('rejects a client-sent repeat_visit with 400', async () => {
    const res = await send(event({ eventType: 'repeat_visit' }));
    expect(res.status).toBe(400);
    expect(res.body.error.details[0]).toMatchObject({
      field: 'eventType',
      message: expect.stringMatching(/^must be one of: .*page_view$/),
    });
    expect(await Activity.countDocuments()).toBe(0);
  });

  it('rejects unknown fields, bad ids and a client clock', async () => {
    const res = await send(
      event({ eventId: 'abc', occurredAt: '2020-01-01', company: String(mine._id) }),
    );
    expect(res.status).toBe(400);
    expect(fieldsOf(res)).toEqual(expect.arrayContaining(['eventId', 'occurredAt', 'company']));
  });

  it('requires the enquiry fields on a contact form submission', async () => {
    const res = await send(
      event({ eventType: 'contact_form_submission', metadata: { email: 'bad' } }),
    );
    expect(res.status).toBe(400);
    expect(fieldsOf(res)).toEqual(expect.arrayContaining(['metadata.name', 'metadata.email']));
  });

  it('accepts a non-scoring page_view (Q-08)', async () => {
    const res = await send(event({ eventType: 'page_view', page: '/about.html' }));
    expect(res.status).toBe(201);
  });
});

describe('POST /api/activities — recording', () => {
  it('stores an event for the company the tracker was identified as', async () => {
    const body = event({
      eventType: 'pricing_page_visit',
      page: '/pricing.html',
      domain: 'mine.example',
    });
    const res = await send(body);
    expect(res.status).toBe(201);
    expect(res.body.data).toEqual({ eventId: body.eventId, duplicate: false });

    const stored = await Activity.findOne({ eventId: body.eventId });
    expect(stored.company).toEqual(mine._id);
    expect(stored.eventType).toBe('pricing_page_visit');
    // Task 08: the score is recalculated as soon as the event is stored.
    const company = await Company.findById(mine._id);
    expect(company).toMatchObject({ intentScore: 20, intentLevel: 'Low' });
    expect(company.lastActivityAt).toEqual(stored.occurredAt);
  });

  it('keeps an anonymous visitor unattributed', async () => {
    const body = event({ domain: 'nobody-knows.example' });
    expect((await send(body)).status).toBe(201);
    expect((await Activity.findOne({ eventId: body.eventId })).company).toBeNull();
  });

  it('stores the same eventId only once', async () => {
    const body = event({ domain: 'mine.example' });
    expect((await send(body)).status).toBe(201);
    const again = await send(body);
    expect(again.status).toBe(200);
    expect(again.body.data).toEqual({ eventId: body.eventId, duplicate: true });
    expect(await Activity.countDocuments({ eventId: body.eventId })).toBe(1);
    expect((await Company.findById(mine._id)).intentScore).toBe(5);
  });

  it("adds exactly one repeat_visit for a returning visitor's new session", async () => {
    const visitorId = randomUUID();
    const first = randomUUID();
    const second = randomUUID();
    await send(event({ visitorId, sessionId: first, domain: 'mine.example' }));
    await send(event({ visitorId, sessionId: first, eventType: 'product_page_visit' }));
    expect(await Activity.countDocuments({ eventType: 'repeat_visit' })).toBe(0);

    const opener = event({ visitorId, sessionId: second });
    await Promise.all([
      send(opener),
      send(event({ visitorId, sessionId: second, eventType: 'pricing_page_visit' })),
    ]);
    await send(opener); // a retry adds nothing
    await send(event({ visitorId, sessionId: second, eventType: 'brochure_download' }));

    const repeats = await Activity.find({ eventType: 'repeat_visit' });
    expect(repeats).toHaveLength(1);
    // Session 1: homepage 5 + product 10; session 2: homepage 5 + pricing 20 + brochure 15 + repeat 10.
    expect(await Company.findById(mine._id)).toMatchObject({
      intentScore: 65,
      intentLevel: 'Medium',
    });
    expect(repeats[0]).toMatchObject({ sessionId: second, company: mine._id });
    // Dated just before the event that revealed it, so the timeline reads in order.
    const firstOfSession = await Activity.findOne({
      sessionId: second,
      eventType: trusted({ $ne: 'repeat_visit' }),
    }).sort({ occurredAt: 1 });
    expect(repeats[0].occurredAt.getTime()).toBeLessThan(firstOfSession.occurredAt.getTime());
  });

  it('attributes later events of an identified visitor without a domain hint', async () => {
    const visitorId = randomUUID();
    await send(event({ visitorId, domain: 'other.example' }));
    const later = event({ visitorId, eventType: 'product_page_visit' });
    await send(later);
    expect((await Activity.findOne({ eventId: later.eventId })).company).toEqual(otherCo._id);
  });
});

describe('POST /api/activities/identify', () => {
  it('back-fills the earlier anonymous events of that visitor only', async () => {
    const visitorId = randomUUID();
    const sessionId = randomUUID(); // one session, so no repeat_visit joins in
    const a = event({ visitorId, sessionId });
    const b = event({ visitorId, sessionId, eventType: 'product_page_visit' });
    const stranger = event();
    await Promise.all([send(a), send(b), send(stranger)]);

    const res = await identify({ visitorId, domain: 'https://www.MINE.example/contact' });
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({ identified: true, updated: 2 });
    expect(await Activity.countDocuments({ visitorId, company: mine._id })).toBe(2);
    expect((await Activity.findOne({ eventId: stranger.eventId })).company).toBeNull();
    // Back-filled events count towards the score: homepage 5 + product 10.
    expect(await Company.findById(mine._id)).toMatchObject({ intentScore: 15 });
    expect((await Company.findById(mine._id)).lastActivityAt).not.toBeNull();
  });

  it('does not move events already attributed to another company', async () => {
    const visitorId = randomUUID();
    const known = event({ visitorId, domain: 'other.example' });
    await send(known);
    const res = await identify({ visitorId, domain: 'mine.example' });
    expect(res.body.data).toEqual({ identified: true, updated: 0 });
    expect((await Activity.findOne({ eventId: known.eventId })).company).toEqual(otherCo._id);
  });

  it('says only that an unknown domain matched nothing', async () => {
    const res = await identify({ visitorId: randomUUID(), domain: 'unknown.example' });
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({ identified: false, updated: 0 });
  });

  it('needs the site key and a valid body', async () => {
    const noKey = await request(app)
      .post('/api/activities/identify')
      .send({ visitorId: randomUUID(), domain: 'mine.example' });
    expect(noKey.status).toBe(401);
    const bad = await identify({ visitorId: 'x' });
    expect(bad.status).toBe(400);
    expect(fieldsOf(bad)).toEqual(expect.arrayContaining(['visitorId', 'domain']));
  });
});

describe('contact form submissions', () => {
  const submit = (metadata, extra = {}) =>
    send(
      event({ eventType: 'contact_form_submission', page: '/contact.html', metadata, ...extra }),
    );

  it("creates a contact and a website_enquiry lead for the company's rep", async () => {
    const res = await submit(form());
    expect(res.status).toBe(201);

    const contact = await Contact.findOne({ email: 'priya@mine.example' });
    expect(contact).toMatchObject({ firstName: 'Priya', lastName: 'Shah', company: mine._id });
    const lead = await Lead.findOne({ contact: contact._id });
    expect(lead).toMatchObject({
      source: 'website_enquiry',
      status: 'New',
      company: mine._id,
      assignedTo: rep.user._id,
      estimatedValue: 0,
    });
    expect(lead.notes).toHaveLength(1);
    expect(lead.notes[0]).toMatchObject({
      text: 'Please share pricing for 3 stores.',
      author: null,
    });
    expect((await Activity.findOne({ eventType: 'contact_form_submission' })).company).toEqual(
      mine._id,
    );
  });

  it('reuses the contact and adds to their open enquiry lead on a second submission', async () => {
    await Contact.create({
      firstName: 'P',
      lastName: 'S',
      email: 'priya@mine.example',
      company: mine._id,
    });
    await submit(form());
    await submit(form({ message: 'Also need GST invoicing.' }));
    expect(await Contact.countDocuments({ email: 'priya@mine.example' })).toBe(1);
    const leads = await Lead.find({ source: 'website_enquiry' });
    expect(leads).toHaveLength(1);
    expect(leads[0].notes.map((n) => n.text)).toEqual([
      'Please share pricing for 3 stores.',
      'Also need GST invoicing.',
    ]);
  });

  it('opens a new lead once the earlier enquiry lead is closed', async () => {
    await submit(form());
    await Lead.updateMany({}, { status: 'Lost' });
    await submit(form());
    expect(await Lead.countDocuments({ source: 'website_enquiry' })).toBe(2);
  });

  it('creates a Prospect company for an unknown work domain (Q-04)', async () => {
    const res = await submit(
      form({ name: 'Kabir', email: 'kabir@new-gems.example', companyName: 'New Gems' }),
    );
    expect(res.status).toBe(201);
    const company = await Company.findOne({ domain: 'new-gems.example' });
    expect(company).toMatchObject({ name: 'New Gems', status: 'Prospect', assignedTo: null });
    const contact = await Contact.findOne({ company: company._id });
    expect(contact).toMatchObject({ firstName: 'Kabir', lastName: '-' });
    expect(await Lead.findOne({ company: company._id })).toMatchObject({ assignedTo: null });
  });

  it('never makes a company of a free-mail domain', async () => {
    const res = await submit(form({ email: 'someone@gmail.com' }));
    expect(res.status).toBe(201);
    expect(await Company.exists({ domain: 'gmail.com' })).toBeNull();
    expect(await Lead.countDocuments()).toBe(0);
    expect((await Activity.findOne({ eventType: 'contact_form_submission' })).company).toBeNull();
  });

  it('uses the identified company for a free-mail enquiry', async () => {
    await submit(form({ email: 'owner@gmail.com' }), { domain: 'other.example' });
    const lead = await Lead.findOne({ company: otherCo._id });
    expect(lead).toMatchObject({ source: 'website_enquiry', assignedTo: otherRep.user._id });
  });

  it('restores an archived company that sends an enquiry', async () => {
    await Company.updateOne({ _id: mine._id }, { isArchived: true });
    await submit(form());
    expect((await Company.findById(mine._id)).isArchived).toBe(false);
    expect(await Lead.countDocuments({ company: mine._id })).toBe(1);
  });

  it('creates no second lead when the same submission is retried', async () => {
    const body = event({ eventType: 'contact_form_submission', metadata: form() });
    await send(body);
    expect((await send(body)).body.data.duplicate).toBe(true);
    expect(await Lead.countDocuments()).toBe(1);
  });
});

describe('GET /api/activities', () => {
  const list = (user, query = {}) =>
    request(app).get('/api/activities').set(bearer(user.token)).query(query);

  beforeEach(async () => {
    const at = (iso) => new Date(iso);
    await Activity.create([
      {
        eventId: 'a1',
        company: mine._id,
        visitorId: 'v',
        sessionId: 's',
        eventType: 'homepage_visit',
        occurredAt: at('2026-12-01T10:00:00Z'),
      },
      {
        eventId: 'a2',
        company: mine._id,
        visitorId: 'v',
        sessionId: 's',
        eventType: 'pricing_page_visit',
        occurredAt: at('2026-12-03T10:00:00Z'),
      },
      {
        eventId: 'a3',
        company: mine._id,
        visitorId: 'v',
        sessionId: 't',
        eventType: 'repeat_visit',
        occurredAt: at('2026-12-05T10:00:00Z'),
      },
      {
        eventId: 'b1',
        company: otherCo._id,
        visitorId: 'w',
        sessionId: 'u',
        eventType: 'homepage_visit',
        occurredAt: at('2026-12-04T10:00:00Z'),
      },
      {
        eventId: 'c1',
        company: null,
        visitorId: 'x',
        sessionId: 'y',
        eventType: 'page_view',
        occurredAt: at('2026-12-02T10:00:00Z'),
      },
    ]);
  });
  const eventIds = (res) => res.body.data.map((a) => a.eventId);

  it("lists a company's timeline newest first with meta, without visitor ids", async () => {
    const res = await list(admin, { companyId: String(mine._id) });
    expect(res.status).toBe(200);
    expect(eventIds(res)).toEqual(['a3', 'a2', 'a1']);
    expect(res.body.meta).toMatchObject({ page: 1, total: 3 });
    expect(res.body.data[0]).not.toHaveProperty('visitorId');
    expect(res.body.data[0].company).toMatchObject({ name: 'Mine Co' });
  });

  it('filters by event type and date range, and paginates', async () => {
    expect(eventIds(await list(admin, { eventType: 'homepage_visit' }))).toEqual(['b1', 'a1']);
    const ranged = await list(admin, { from: '2026-12-02T00:00:00Z', to: '2026-12-04T23:59:59Z' });
    expect(eventIds(ranged)).toEqual(['b1', 'a2', 'c1']);
    const paged = await list(admin, { limit: 2, page: 2 });
    expect(paged.body.meta).toMatchObject({ page: 2, limit: 2, total: 5, totalPages: 3 });
  });

  it('limits a sales rep to assigned companies', async () => {
    expect(eventIds(await list(rep))).toEqual(['a3', 'a2', 'a1']);
    expect(eventIds(await list(rep, { companyId: String(otherCo._id) }))).toEqual([]);
  });

  it('lets a marketing manager read every timeline', async () => {
    expect((await list(marketing)).body.meta.total).toBe(5);
  });

  it('rejects bad queries and missing tokens', async () => {
    const badType = await list(admin, { eventType: 'nope' });
    expect(badType.status).toBe(400);
    expect(fieldsOf(badType)).toEqual(['eventType']);
    const backwards = await list(admin, { from: '2026-12-05', to: '2026-12-01' });
    expect(backwards.status).toBe(400);
    expect(fieldsOf(backwards)).toEqual(['to']);
    expect((await request(app).get('/api/activities')).status).toBe(401);
  });
});
