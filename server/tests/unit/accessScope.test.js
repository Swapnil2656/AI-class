import {
  activityScope,
  companyScope,
  contactScope,
  leadScope,
  taskScope,
  teamIds,
} from '../../src/services/accessScope.service.js';
import { Activity, Company, Contact, Lead, Task, User } from '../../src/models/index.js';
import { useTestDatabase } from '../helpers/db.js';
import { companyData } from '../helpers/factories.js';

useTestDatabase();

// Scope filters are checked by running them as real queries, because sanitizeFilter would
// silently turn an untrusted $in into a no-match filter.
let admin, manager, rep, otherRep, marketing;
let repCompany, otherCompany, archivedRepCompany;

const ids = (docs) => docs.map((d) => d._id.toString()).sort();
const makeUser = (role, extra = {}) =>
  User.create({
    name: `${role} person`,
    email: `${role}.${Math.random().toString(36).slice(2)}@marketpulse.test`,
    password: 'Password123',
    role,
    ...extra,
  });

beforeEach(async () => {
  admin = await makeUser('admin');
  manager = await makeUser('sales_manager');
  rep = await makeUser('sales_rep', { manager: manager._id });
  otherRep = await makeUser('sales_rep');
  marketing = await makeUser('marketing_manager');

  repCompany = await Company.create(companyData({ website: 'rep.example', assignedTo: rep._id }));
  otherCompany = await Company.create(
    companyData({ website: 'other.example', assignedTo: otherRep._id }),
  );
  archivedRepCompany = await Company.create(
    companyData({ website: 'old.example', assignedTo: rep._id, isArchived: true }),
  );
});

describe('teamIds', () => {
  it("returns the manager's reps", async () => {
    expect((await teamIds(manager)).map(String)).toEqual([rep._id.toString()]);
  });
});

describe('companyScope', () => {
  it('limits Sales Reps to assigned, non-archived companies; hides archived for everyone', async () => {
    expect(ids(await Company.find(await companyScope(rep)))).toEqual(ids([repCompany]));
    for (const user of [admin, manager, marketing]) {
      expect(ids(await Company.find(await companyScope(user)))).toEqual(
        ids([repCompany, otherCompany]),
      );
    }
    expect(archivedRepCompany.isArchived).toBe(true);
  });
});

describe('contactScope and activityScope', () => {
  it("limit Sales Reps to their companies' records", async () => {
    const mine = await Contact.create({
      firstName: 'A',
      lastName: 'B',
      email: 'a@rep.example',
      company: repCompany._id,
    });
    const theirs = await Contact.create({
      firstName: 'C',
      lastName: 'D',
      email: 'c@other.example',
      company: otherCompany._id,
    });
    expect(ids(await Contact.find(await contactScope(rep)))).toEqual(ids([mine]));
    expect(ids(await Contact.find(await contactScope(marketing)))).toEqual(ids([mine, theirs]));

    const event = (company, n) =>
      Activity.create({
        eventId: `event-${n}`,
        visitorId: 'v',
        sessionId: 's',
        eventType: 'homepage_visit',
        company,
      });
    const myEvent = await event(repCompany._id, 1);
    const otherEvent = await event(otherCompany._id, 2);
    expect(ids(await Activity.find(await activityScope(rep)))).toEqual(ids([myEvent]));
    expect(ids(await Activity.find(await activityScope(admin)))).toEqual(
      ids([myEvent, otherEvent]),
    );
  });
});

describe('leadScope', () => {
  let repLead, otherLead, unassignedLead;

  beforeEach(async () => {
    const lead = (assignedTo) =>
      Lead.create({ title: 'Deal', company: repCompany._id, estimatedValue: 1000, assignedTo });
    repLead = await lead(rep._id);
    otherLead = await lead(otherRep._id);
    unassignedLead = await lead(null);
  });

  it('Admin sees all leads', async () => {
    expect(ids(await Lead.find(await leadScope(admin)))).toEqual(
      ids([repLead, otherLead, unassignedLead]),
    );
  });

  it("Sales Manager sees the team's and unassigned leads", async () => {
    expect(ids(await Lead.find(await leadScope(manager)))).toEqual(ids([repLead, unassignedLead]));
  });

  it('Sales Rep sees only assigned leads', async () => {
    expect(ids(await Lead.find(await leadScope(rep)))).toEqual(ids([repLead]));
  });

  it('Marketing Manager has no lead access', async () => {
    await expect(leadScope(marketing)).rejects.toMatchObject({ status: 403 });
  });
});

describe('taskScope', () => {
  it('Admin all; Sales Manager own + team; others own only', async () => {
    const task = (assignedTo) =>
      Task.create({ title: 'Call', assignedTo, createdBy: admin._id, dueDate: new Date() });
    const managerTask = await task(manager._id);
    const repTask = await task(rep._id);
    const otherRepTask = await task(otherRep._id);
    const marketingTask = await task(marketing._id);

    expect(ids(await Task.find(await taskScope(admin)))).toEqual(
      ids([managerTask, repTask, otherRepTask, marketingTask]),
    );
    expect(ids(await Task.find(await taskScope(manager)))).toEqual(ids([managerTask, repTask]));
    expect(ids(await Task.find(await taskScope(rep)))).toEqual(ids([repTask]));
    expect(ids(await Task.find(await taskScope(marketing)))).toEqual(ids([marketingTask]));
  });
});
