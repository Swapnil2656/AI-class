import request from 'supertest';
import { createApp } from '../../src/app.js';
import { Company, Contact, Lead } from '../../src/models/index.js';
import { useTestDatabase } from '../helpers/db.js';
import { bearer, createUserWithToken } from '../helpers/auth.js';
import { companyData } from '../helpers/factories.js';

useTestDatabase();
const app = createApp();

let admin;
let manager;
let rep; // in manager's team
let otherRep; // not in manager's team
let marketing;
let mine;
let otherCo;
let priya; // contact at mine
let arjun; // contact at otherCo
let repLead;
let otherLead;
let openLead; // unassigned

const ids = (res) => res.body.data.map((l) => l._id);
const idOf = (doc) => doc._id.toString();

beforeEach(async () => {
  admin = await createUserWithToken('admin');
  manager = await createUserWithToken('sales_manager');
  rep = await createUserWithToken('sales_rep', { manager: manager.user._id });
  otherRep = await createUserWithToken('sales_rep');
  marketing = await createUserWithToken('marketing_manager');

  [mine, otherCo] = await Company.create([
    companyData({ name: 'Mine Co', website: 'mine.example', assignedTo: rep.user._id }),
    companyData({ name: 'Other Co', website: 'other.example', assignedTo: otherRep.user._id }),
  ]);
  [priya, arjun] = await Contact.create([
    { firstName: 'Priya', lastName: 'Shah', email: 'priya@mine.example', company: mine._id },
    { firstName: 'Arjun', lastName: 'Mehta', email: 'arjun@other.example', company: otherCo._id },
  ]);
  // Created one by one so -createdAt order is predictable.
  repLead = await Lead.create({
    title: 'Mine ERP rollout',
    company: mine._id,
    contact: priya._id,
    assignedTo: rep.user._id,
    status: 'Qualified',
    estimatedValue: 500_000,
    notes: [{ text: 'Intro call done', author: rep.user._id }],
  });
  otherLead = await Lead.create({
    title: 'Other Co pilot',
    company: otherCo._id,
    contact: arjun._id,
    assignedTo: otherRep.user._id,
    estimatedValue: 900_000,
  });
  openLead = await Lead.create({
    title: 'Mine Co add-on',
    company: mine._id,
    estimatedValue: 100_000,
  });
});

const newLead = (overrides = {}) => ({
  title: 'Inventory module',
  company: idOf(mine),
  contact: idOf(priya),
  estimatedValue: 250_000,
  ...overrides,
});

describe('GET /api/leads', () => {
  it('gives Admin every lead, newest first, with names and without notes', async () => {
    const res = await request(app).get('/api/leads').set(bearer(admin.token));
    expect(res.status).toBe(200);
    expect(ids(res)).toEqual([idOf(openLead), idOf(otherLead), idOf(repLead)]);
    expect(res.body.data[2]).toMatchObject({
      company: { name: 'Mine Co' },
      contact: { firstName: 'Priya', lastName: 'Shah' },
      assignedTo: { name: rep.user.name },
    });
    expect(res.body.data[2]).not.toHaveProperty('notes');
    expect(res.body.meta.total).toBe(3);
  });

  it("gives a Sales Manager their team's leads and unassigned leads", async () => {
    const res = await request(app).get('/api/leads').set(bearer(manager.token));
    expect(ids(res)).toEqual([idOf(openLead), idOf(repLead)]);
  });

  it('gives a Sales Rep only their own leads, even when asking for another rep', async () => {
    const own = await request(app).get('/api/leads').set(bearer(rep.token));
    expect(ids(own)).toEqual([idOf(repLead)]);
    const other = await request(app)
      .get(`/api/leads?assignedTo=${otherRep.user._id}`)
      .set(bearer(rep.token));
    expect(other.body.data).toEqual([]);
  });

  it('forbids Marketing Managers and requires a token', async () => {
    expect((await request(app).get('/api/leads').set(bearer(marketing.token))).status).toBe(403);
    expect((await request(app).get('/api/leads')).status).toBe(401);
  });

  it.each([
    ['status=Qualified', () => [repLead]],
    [`companyId=OTHER`, () => [otherLead]],
    ['assignedTo=unassigned', () => [openLead]],
    ['sort=-estimatedValue', () => [otherLead, repLead, openLead]],
  ])('filters and sorts: %s', async (query, expected) => {
    const res = await request(app)
      .get(`/api/leads?${query.replace('OTHER', idOf(otherCo))}`)
      .set(bearer(admin.token));
    expect(ids(res)).toEqual(expected().map(idOf));
  });

  it('rejects an unknown status or assignee value', async () => {
    for (const query of ['status=Won', 'assignedTo=nobody']) {
      const res = await request(app).get(`/api/leads?${query}`).set(bearer(admin.token));
      expect(res.status).toBe(400);
    }
  });
});

describe('GET /api/leads/:id', () => {
  it('returns the lead with notes and their authors', async () => {
    const res = await request(app).get(`/api/leads/${repLead._id}`).set(bearer(rep.token));
    expect(res.status).toBe(200);
    expect(res.body.data.notes).toEqual([
      expect.objectContaining({
        text: 'Intro call done',
        author: expect.objectContaining({ name: rep.user.name }),
      }),
    ]);
  });

  it("hides another rep's lead and another team's lead behind 404", async () => {
    expect(
      (await request(app).get(`/api/leads/${otherLead._id}`).set(bearer(rep.token))).status,
    ).toBe(404);
    expect(
      (await request(app).get(`/api/leads/${otherLead._id}`).set(bearer(manager.token))).status,
    ).toBe(404);
  });
});

describe('POST /api/leads', () => {
  it("assigns a rep's new lead to themselves by default", async () => {
    const res = await request(app).post('/api/leads').set(bearer(rep.token)).send(newLead());
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({
      status: 'New',
      source: 'manual',
      company: { name: 'Mine Co' },
      contact: { firstName: 'Priya' },
      assignedTo: { name: rep.user.name },
      convertedAt: null,
    });
  });

  it('stops a rep assigning to someone else or using a company not assigned to them', async () => {
    const toOther = await request(app)
      .post('/api/leads')
      .set(bearer(rep.token))
      .send(newLead({ assignedTo: idOf(otherRep.user) }));
    expect(toOther.status).toBe(400);
    expect(toOther.body.error.details[0].field).toBe('assignedTo');

    const wrongCompany = await request(app)
      .post('/api/leads')
      .set(bearer(rep.token))
      .send(newLead({ company: idOf(otherCo), contact: idOf(arjun) }));
    expect(wrongCompany.status).toBe(400);
    expect(wrongCompany.body.error.details[0].field).toBe('company');
  });

  it('rejects a contact from another company (rule 3)', async () => {
    const res = await request(app)
      .post('/api/leads')
      .set(bearer(admin.token))
      .send(newLead({ contact: idOf(arjun) }));
    expect(res.status).toBe(400);
    expect(res.body.error.details).toEqual([expect.objectContaining({ field: 'contact' })]);
  });

  it('lets a Sales Manager assign only within their team', async () => {
    const team = await request(app)
      .post('/api/leads')
      .set(bearer(manager.token))
      .send(newLead({ assignedTo: idOf(rep.user) }));
    expect(team.status).toBe(201);
    const outside = await request(app)
      .post('/api/leads')
      .set(bearer(manager.token))
      .send(newLead({ assignedTo: idOf(otherRep.user) }));
    expect(outside.status).toBe(400);
  });

  it('lets an Admin assign any active rep, but not a manager or an inactive rep', async () => {
    const ok = await request(app)
      .post('/api/leads')
      .set(bearer(admin.token))
      .send(newLead({ assignedTo: idOf(otherRep.user) }));
    expect(ok.status).toBe(201);

    const inactive = await createUserWithToken('sales_rep', { isActive: false });
    for (const user of [manager.user, inactive.user]) {
      const res = await request(app)
        .post('/api/leads')
        .set(bearer(admin.token))
        .send(newLead({ assignedTo: idOf(user) }));
      expect(res.status).toBe(400);
    }
  });

  it('sets convertedAt when a lead is created as Converted', async () => {
    const res = await request(app)
      .post('/api/leads')
      .set(bearer(admin.token))
      .send(newLead({ status: 'Converted' }));
    expect(res.body.data.convertedAt).not.toBeNull();
  });

  it('forbids Marketing Managers and refuses server-set fields', async () => {
    const forbidden = await request(app)
      .post('/api/leads')
      .set(bearer(marketing.token))
      .send(newLead());
    expect(forbidden.status).toBe(403);
    const bad = await request(app)
      .post('/api/leads')
      .set(bearer(admin.token))
      .send(newLead({ source: 'website_enquiry', estimatedValue: -5 }));
    expect(bad.status).toBe(400);
    expect(bad.body.error.details.map((d) => d.field).sort()).toEqual(['estimatedValue', 'source']);
  });
});

describe('PUT /api/leads/:id', () => {
  it('lets a rep update status, value and follow-up date of their own lead', async () => {
    const res = await request(app)
      .put(`/api/leads/${repLead._id}`)
      .set(bearer(rep.token))
      .send({ status: 'Proposal', estimatedValue: 650_000, nextFollowUpAt: '2026-12-20' });
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ status: 'Proposal', estimatedValue: 650_000 });
    expect(res.body.data.nextFollowUpAt).toBe('2026-12-20T00:00:00.000Z');
  });

  it('sets convertedAt on Converted and clears it when the lead leaves Converted', async () => {
    const converted = await request(app)
      .put(`/api/leads/${repLead._id}`)
      .set(bearer(rep.token))
      .send({ status: 'Converted' });
    expect(new Date(converted.body.data.convertedAt).getTime()).toBeGreaterThan(
      Date.now() - 60_000,
    );

    const reopened = await request(app)
      .put(`/api/leads/${repLead._id}`)
      .set(bearer(rep.token))
      .send({ status: 'Negotiation' });
    expect(reopened.body.data.convertedAt).toBeNull();
  });

  it("returns 404 for another rep's lead", async () => {
    const res = await request(app)
      .put(`/api/leads/${otherLead._id}`)
      .set(bearer(rep.token))
      .send({ status: 'Lost' });
    expect(res.status).toBe(404);
  });

  it('stops a rep reassigning or unassigning their lead', async () => {
    for (const assignedTo of [idOf(otherRep.user), null]) {
      const res = await request(app)
        .put(`/api/leads/${repLead._id}`)
        .set(bearer(rep.token))
        .send({ assignedTo });
      expect(res.status).toBe(400);
    }
    const same = await request(app)
      .put(`/api/leads/${repLead._id}`)
      .set(bearer(rep.token))
      .send({ assignedTo: idOf(rep.user), title: 'Mine ERP rollout v2' });
    expect(same.status).toBe(200);
  });

  it('lets a Sales Manager assign an unassigned lead to their team only', async () => {
    const outside = await request(app)
      .put(`/api/leads/${openLead._id}`)
      .set(bearer(manager.token))
      .send({ assignedTo: idOf(otherRep.user) });
    expect(outside.status).toBe(400);
    const team = await request(app)
      .put(`/api/leads/${openLead._id}`)
      .set(bearer(manager.token))
      .send({ assignedTo: idOf(rep.user) });
    expect(team.status).toBe(200);
    expect(team.body.data.assignedTo.name).toBe(rep.user.name);
  });

  it('rejects a contact from another company and any change of company', async () => {
    const contact = await request(app)
      .put(`/api/leads/${repLead._id}`)
      .set(bearer(admin.token))
      .send({ contact: idOf(arjun) });
    expect(contact.status).toBe(400);
    const company = await request(app)
      .put(`/api/leads/${repLead._id}`)
      .set(bearer(admin.token))
      .send({ company: idOf(otherCo) });
    expect(company.status).toBe(400);
  });
});

describe('POST /api/leads/:id/notes', () => {
  it('appends a note with author and time', async () => {
    const res = await request(app)
      .post(`/api/leads/${repLead._id}/notes`)
      .set(bearer(rep.token))
      .send({ text: '  Sent the proposal  ' });
    expect(res.status).toBe(201);
    const notes = res.body.data.notes;
    expect(notes).toHaveLength(2);
    expect(notes[1]).toMatchObject({ text: 'Sent the proposal', author: { name: rep.user.name } });
    expect(Number.isNaN(Date.parse(notes[1].createdAt))).toBe(false);
  });

  it('rejects an empty note and hides leads out of scope', async () => {
    const empty = await request(app)
      .post(`/api/leads/${repLead._id}/notes`)
      .set(bearer(rep.token))
      .send({ text: '   ' });
    expect(empty.status).toBe(400);
    const hidden = await request(app)
      .post(`/api/leads/${otherLead._id}/notes`)
      .set(bearer(rep.token))
      .send({ text: 'Hi' });
    expect(hidden.status).toBe(404);
  });
});

describe('DELETE /api/leads/:id', () => {
  it("lets a Sales Manager delete their team's lead but not another team's", async () => {
    expect(
      (await request(app).delete(`/api/leads/${repLead._id}`).set(bearer(manager.token))).status,
    ).toBe(200);
    expect(await Lead.exists({ _id: repLead._id })).toBeNull();
    expect(
      (await request(app).delete(`/api/leads/${otherLead._id}`).set(bearer(manager.token))).status,
    ).toBe(404);
  });

  it('forbids Sales Reps', async () => {
    const res = await request(app).delete(`/api/leads/${repLead._id}`).set(bearer(rep.token));
    expect(res.status).toBe(403);
  });
});
