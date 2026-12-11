import request from 'supertest';
import { createApp } from '../../src/app.js';
import { Company, Lead, Task } from '../../src/models/index.js';
import { useTestDatabase } from '../helpers/db.js';
import { bearer, createUserWithToken } from '../helpers/auth.js';
import { companyData, objectId } from '../helpers/factories.js';

useTestDatabase();
const app = createApp();

const HOUR = 60 * 60 * 1000;
const inHours = (hours) => new Date(Date.now() + hours * HOUR);

let admin;
let manager;
let rep; // in manager's team
let otherRep; // not in manager's team
let marketing;
let mine; // assigned to rep
let otherCo; // assigned to otherRep
let repLead;
let otherLead;

const idOf = (doc) => doc._id.toString();
const ids = (res) => res.body.data.map((t) => t._id);
const api = (method, url, who, body) => {
  const req = request(app)[method](`/api/tasks${url}`).set(bearer(who.token));
  return body === undefined ? req : req.send(body);
};
const makeTask = (who, overrides = {}) =>
  Task.create({
    title: 'Follow-up call',
    assignedTo: who.user._id,
    createdBy: who.user._id,
    dueDate: inHours(48),
    ...overrides,
  });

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
  [repLead, otherLead] = await Lead.create([
    { title: 'Mine ERP', company: mine._id, assignedTo: rep.user._id, estimatedValue: 1 },
    {
      title: 'Other pilot',
      company: otherCo._id,
      assignedTo: otherRep.user._id,
      estimatedValue: 1,
    },
  ]);
});

describe('authentication', () => {
  it.each([
    ['get', ''],
    ['post', ''],
    ['get', `/${objectId()}`],
    ['put', `/${objectId()}`],
    ['delete', `/${objectId()}`],
  ])('%s /api/tasks%s without a token → 401', async (method, url) => {
    const res = await request(app)[method](`/api/tasks${url}`);
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });
});

describe('POST /api/tasks', () => {
  const body = (overrides = {}) => ({
    title: 'Send proposal',
    dueDate: inHours(72).toISOString(),
    ...overrides,
  });

  it('assigns a task to its creator by default (TASK-01)', async () => {
    const res = await api('post', '', rep, body({ description: 'Pricing for 50 seats' }));
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({
      title: 'Send proposal',
      description: 'Pricing for 50 seats',
      status: 'Pending',
      completedAt: null,
      assignedTo: { _id: idOf(rep.user), name: rep.user.name },
      createdBy: { _id: idOf(rep.user) },
    });
  });

  it('links a lead and takes its company with it (TASK-02)', async () => {
    const res = await api('post', '', rep, body({ lead: idOf(repLead) }));
    expect(res.status).toBe(201);
    expect(res.body.data.lead).toMatchObject({ _id: idOf(repLead), title: 'Mine ERP' });
    expect(res.body.data.company).toMatchObject({ _id: idOf(mine), name: 'Mine Co' });
  });

  it('rejects a company or lead outside the creator scope (TASK-02)', async () => {
    const company = await api('post', '', rep, body({ company: idOf(otherCo) }));
    expect(company.status).toBe(400);
    expect(company.body.error.details).toEqual([expect.objectContaining({ field: 'company' })]);

    const lead = await api('post', '', rep, body({ lead: idOf(otherLead) }));
    expect(lead.status).toBe(400);
    expect(lead.body.error.details).toEqual([expect.objectContaining({ field: 'lead' })]);
  });

  it("links a rep's lead at a company assigned to another rep", async () => {
    // A manager gave the rep a lead at otherRep's account.
    const handedOver = await Lead.create({
      title: 'Handed over',
      company: otherCo._id,
      assignedTo: rep.user._id,
      estimatedValue: 1,
    });
    const res = await api(
      'post',
      '',
      rep,
      body({ lead: idOf(handedOver), company: idOf(otherCo) }),
    );
    expect(res.status).toBe(201);
    expect(res.body.data.company._id).toBe(idOf(otherCo));
  });

  it('rejects a lead that belongs to a different company than the one linked', async () => {
    const res = await api('post', '', admin, body({ company: idOf(mine), lead: idOf(otherLead) }));
    expect(res.status).toBe(400);
    expect(res.body.error.details[0]).toMatchObject({ field: 'lead' });
  });

  it('does not let a Marketing Manager link a lead', async () => {
    const res = await api('post', '', marketing, body({ lead: idOf(repLead) }));
    expect(res.status).toBe(400);
    expect(res.body.error.details[0]).toMatchObject({ field: 'lead' });
  });

  it('applies the assignment rules: rep self, manager own team, Admin anyone', async () => {
    expect((await api('post', '', rep, body({ assignedTo: idOf(otherRep.user) }))).status).toBe(
      400,
    );
    expect((await api('post', '', marketing, body({ assignedTo: idOf(rep.user) }))).status).toBe(
      400,
    );
    expect((await api('post', '', manager, body({ assignedTo: idOf(rep.user) }))).status).toBe(201);
    expect((await api('post', '', manager, body({ assignedTo: idOf(otherRep.user) }))).status).toBe(
      400,
    );
    expect((await api('post', '', admin, body({ assignedTo: idOf(marketing.user) }))).status).toBe(
      201,
    );
  });

  it('refuses an inactive assignee, a server-set field, Overdue and a date without a time zone', async () => {
    const inactive = await createUserWithToken('sales_rep', { isActive: false });
    expect((await api('post', '', admin, body({ assignedTo: idOf(inactive.user) }))).status).toBe(
      400,
    );
    const createdBy = await api('post', '', rep, body({ createdBy: idOf(admin.user) }));
    expect(createdBy.body.error.details[0]).toMatchObject({ field: 'createdBy' });
    expect((await api('post', '', rep, body({ status: 'Overdue' }))).status).toBe(400);
    expect((await api('post', '', rep, body({ dueDate: '2026-12-20' }))).status).toBe(400);
  });
});

describe('GET /api/tasks', () => {
  let pending;
  let inProgress;
  let lateOpen; // past due, not yet marked by the job
  let marked; // marked Overdue by the job
  let done;
  let otherRepTask;
  let managerTask;

  beforeEach(async () => {
    pending = await makeTask(rep, { title: 'B pending', dueDate: inHours(30) });
    inProgress = await makeTask(rep, {
      title: 'A in progress',
      status: 'In Progress',
      dueDate: inHours(10),
    });
    lateOpen = await makeTask(rep, { title: 'Late', dueDate: inHours(-2) });
    marked = await makeTask(rep, { title: 'Marked', status: 'Overdue', dueDate: inHours(-30) });
    done = await makeTask(rep, { title: 'Done', status: 'Completed', dueDate: inHours(-5) });
    otherRepTask = await makeTask(otherRep);
    managerTask = await makeTask(manager);
  });

  it('pending view: open tasks not yet due, soonest first (TASK-04)', async () => {
    const res = await api('get', '?view=pending', rep);
    expect(res.status).toBe(200);
    expect(ids(res)).toEqual([idOf(inProgress), idOf(pending)]);
    expect(res.body.meta).toMatchObject({ total: 2, page: 1 });
  });

  it('overdue view: marked tasks and open tasks already past due (TASK-04)', async () => {
    const res = await api('get', '?view=overdue', rep);
    expect(ids(res)).toEqual([idOf(marked), idOf(lateOpen)]);
  });

  it('completed view and status filter', async () => {
    expect(ids(await api('get', '?view=completed', rep))).toEqual([idOf(done)]);
    expect(ids(await api('get', '?status=In%20Progress', rep))).toEqual([idOf(inProgress)]);
  });

  it('scopes the list: rep own, manager own team and self, Admin all', async () => {
    expect(ids(await api('get', '', rep))).not.toContain(idOf(otherRepTask));
    const managerIds = ids(await api('get', '?limit=100', manager));
    expect(managerIds).toHaveLength(6);
    expect(managerIds).toEqual(expect.arrayContaining([idOf(managerTask), idOf(pending)]));
    expect(managerIds).not.toContain(idOf(otherRepTask));
    expect((await api('get', '?limit=100', admin)).body.meta.total).toBe(7);
  });

  it('filters by assignee within the scope', async () => {
    expect(ids(await api('get', `?assignedTo=${idOf(manager.user)}`, manager))).toEqual([
      idOf(managerTask),
    ]);
    // Another team's rep: nothing, not an error.
    expect((await api('get', `?assignedTo=${idOf(otherRep.user)}`, manager)).body.data).toEqual([]);
  });

  it('rejects an unknown view', async () => {
    expect((await api('get', '?view=later', rep)).status).toBe(400);
  });
});

describe('GET, PUT, DELETE /api/tasks/:id', () => {
  let repTask;

  beforeEach(async () => {
    repTask = await makeTask(rep, { createdBy: manager.user._id });
  });

  it("a rep cannot read, change or delete another rep's task (404)", async () => {
    expect((await api('get', `/${idOf(repTask)}`, otherRep)).status).toBe(404);
    expect((await api('put', `/${idOf(repTask)}`, otherRep, { title: 'Mine now' })).status).toBe(
      404,
    );
    expect((await api('delete', `/${idOf(repTask)}`, otherRep)).status).toBe(404);
    expect((await Task.findById(repTask._id)).title).toBe('Follow-up call');
  });

  it('marks a task complete and back (TASK-03)', async () => {
    const done = await api('put', `/${idOf(repTask)}`, rep, { status: 'Completed' });
    expect(done.status).toBe(200);
    expect(done.body.data.status).toBe('Completed');
    expect(new Date(done.body.data.completedAt).getTime()).toBeGreaterThan(Date.now() - 60_000);

    const reopened = await api('put', `/${idOf(repTask)}`, rep, { status: 'In Progress' });
    expect(reopened.body.data).toMatchObject({ status: 'In Progress', completedAt: null });
  });

  it('moving an overdue task into the future makes it Pending again', async () => {
    await Task.updateOne({ _id: repTask._id }, { status: 'Overdue', dueDate: inHours(-3) });
    const res = await api('put', `/${idOf(repTask)}`, rep, { dueDate: inHours(24).toISOString() });
    expect(res.body.data.status).toBe('Pending');
  });

  it('checks reassignment and new links like create', async () => {
    expect(
      (await api('put', `/${idOf(repTask)}`, rep, { assignedTo: idOf(otherRep.user) })).status,
    ).toBe(400);
    expect((await api('put', `/${idOf(repTask)}`, rep, { company: idOf(otherCo) })).status).toBe(
      400,
    );
    const linked = await api('put', `/${idOf(repTask)}`, rep, { lead: idOf(repLead) });
    expect(linked.body.data.company._id).toBe(idOf(mine));
    const unlinked = await api('put', `/${idOf(repTask)}`, rep, { lead: null, company: null });
    expect(unlinked.body.data).toMatchObject({ lead: null, company: null });
  });

  it('refuses an empty update', async () => {
    expect((await api('put', `/${idOf(repTask)}`, rep, {})).status).toBe(400);
  });

  it('only the creator, a Sales Manager or an Admin may delete', async () => {
    // The manager created repTask, so the rep (assignee only) may not delete it.
    expect((await api('delete', `/${idOf(repTask)}`, rep)).status).toBe(403);
    const own = await makeTask(rep);
    expect((await api('delete', `/${idOf(own)}`, rep)).status).toBe(200);
    expect((await api('delete', `/${idOf(repTask)}`, manager)).status).toBe(200);
    expect(await Task.countDocuments()).toBe(0);
  });

  it('returns 404 for an unknown id and 400 for a malformed one', async () => {
    expect((await api('get', `/${objectId()}`, admin)).status).toBe(404);
    expect((await api('get', '/not-an-id', admin)).status).toBe(400);
  });
});
