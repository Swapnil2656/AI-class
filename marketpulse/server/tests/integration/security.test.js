import request from 'supertest';
import { createApp } from '../../src/app.js';
import { loginLimiter, trackingLimiter } from '../../src/middleware/rateLimiters.js';
import {
  Campaign,
  CampaignAccount,
  Company,
  Contact,
  Lead,
  Notification,
  Task,
  User,
} from '../../src/models/index.js';
import activityRoutes from '../../src/routes/activity.routes.js';
import authRoutes from '../../src/routes/auth.routes.js';
import { useTestDatabase } from '../helpers/db.js';
import { bearer, createUserWithToken, TEST_PASSWORD } from '../helpers/auth.js';
import { companyData } from '../helpers/factories.js';

// Task 12 security checklist (architecture §7): mass assignment, operator injection,
// sensitive fields in responses and rate-limit wiring, tested against the real routes.

useTestDatabase();
const app = createApp();

const DAY = 24 * 60 * 60 * 1000;
let admin;
let manager;
let rep;
let marketing;
let company;
let lead;
let task;
let campaign;

const api = (method, url, who, body) => {
  const req = request(app)[method](`/api${url}`);
  if (who) req.set(bearer(who.token));
  return body === undefined ? req : req.send(body);
};

beforeEach(async () => {
  admin = await createUserWithToken('admin');
  manager = await createUserWithToken('sales_manager');
  rep = await createUserWithToken('sales_rep', { manager: manager.user._id });
  marketing = await createUserWithToken('marketing_manager');

  company = await Company.create(
    companyData({ assignedTo: rep.user._id, intentScore: 20, intentLevel: 'Low' }),
  );
  await Contact.create({
    firstName: 'Priya',
    lastName: 'Shah',
    email: 'priya@abc-jewels.example',
    company: company._id,
  });
  lead = await Lead.create({
    title: 'ERP rollout',
    company: company._id,
    assignedTo: rep.user._id,
    estimatedValue: 1000,
    notes: [{ text: 'First call', author: manager.user._id }],
  });
  task = await Task.create({
    title: 'Call back',
    assignedTo: rep.user._id,
    createdBy: manager.user._id,
    company: company._id,
    lead: lead._id,
    dueDate: new Date(Date.now() + DAY),
  });
  campaign = await Campaign.create({
    name: 'Spring',
    status: 'Active',
    startDate: new Date(Date.now() - DAY),
    endDate: new Date(Date.now() + 10 * DAY),
    createdBy: marketing.user._id,
  });
  await CampaignAccount.create({
    campaign: campaign._id,
    company: company._id,
    addedBy: marketing.user._id,
  });
  await Notification.create({
    recipient: rep.user._id,
    type: 'lead_assigned',
    title: 'Lead assigned to you',
    message: 'ERP rollout is now yours.',
    entityType: 'lead',
    entityId: lead._id,
  });
});

describe('mass assignment: protected fields in a body are refused', () => {
  const cases = [
    ['a rep making themselves admin', 'put', '/users/me', () => rep, { role: 'admin' }],
    ['a rep resetting their token version', 'put', '/users/me', () => rep, { tokenVersion: 0 }],
    ['a rep changing their active flag', 'put', '/users/me', () => rep, { isActive: true }],
    ['an admin setting tokenVersion', 'put', '/users/:rep', () => admin, { tokenVersion: 0 }],
    ['an admin setting a password', 'put', '/users/:rep', () => admin, { password: 'Passw0rd!' }],
    [
      'a new company with an intent score',
      'post',
      '/companies',
      () => admin,
      { ...companyData({ name: 'X', website: 'x.example' }), intentScore: 99 },
    ],
    [
      'a company edit setting its intent',
      'put',
      '/companies/:company',
      () => admin,
      { intentScore: 99, intentLevel: 'High' },
    ],
    [
      'a company edit un-archiving it',
      'put',
      '/companies/:company',
      () => admin,
      { isArchived: false },
    ],
    [
      'a lead edit setting convertedAt',
      'put',
      '/leads/:lead',
      () => rep,
      { convertedAt: new Date() },
    ],
    [
      'a lead edit moving it to another company',
      'put',
      '/leads/:lead',
      () => admin,
      { company: '64b7f1f1f1f1f1f1f1f1f1f1' },
    ],
    [
      'a campaign with a chosen creator',
      'post',
      '/campaigns',
      () => marketing,
      {
        name: 'Fake owner',
        startDate: '2030-01-01',
        endDate: '2030-01-31',
        createdBy: '64b7f1f1f1f1f1f1f1f1f1f1',
      },
    ],
    [
      'a task with a chosen creator',
      'post',
      '/tasks',
      () => rep,
      {
        title: 'Spoofed',
        dueDate: new Date(Date.now() + DAY).toISOString(),
        createdBy: '64b7f1f1f1f1f1f1f1f1f1f1',
      },
    ],
    [
      'a task edit setting completedAt',
      'put',
      '/tasks/:task',
      () => rep,
      { completedAt: new Date() },
    ],
  ];

  it.each(cases)('rejects %s with 400', async (_label, method, url, who, body) => {
    const path = url
      .replace(':rep', rep.user._id)
      .replace(':company', company._id)
      .replace(':lead', lead._id)
      .replace(':task', task._id);
    const res = await api(method, path, who(), body);
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('leaves the records unchanged', async () => {
    await api('put', '/users/me', rep, { role: 'admin', tokenVersion: 0 });
    await api('put', `/companies/${company._id}`, admin, { intentScore: 99 });
    const [user, stored] = await Promise.all([
      User.findById(rep.user._id).select('+tokenVersion'),
      Company.findById(company._id),
    ]);
    expect(user.role).toBe('sales_rep');
    expect(stored.intentScore).toBe(20);
  });
});

describe('operator injection', () => {
  it.each([
    [{ email: { $ne: null }, password: { $ne: null } }],
    [{ email: 'someone@marketpulse.test', password: { $gt: '' } }],
    [{ email: { $regex: '.*' }, password: TEST_PASSWORD }],
  ])('refuses operators in the login body: %j', async (body) => {
    const res = await api('post', '/auth/login', null, body);
    expect(res.status).toBe(400);
    expect(res.body.data).toBeUndefined();
  });

  it('ignores operators in query parameters instead of running them', async () => {
    await Company.create(
      companyData({ name: 'Other Co', website: 'other.example', industry: 'Retail' }),
    );
    const all = await api('get', '/companies', admin);
    const filtered = await api('get', '/companies?industry=Retail', admin);
    expect(filtered.body.meta.total).toBe(1);

    // Express 5 parses `industry[$ne]` as a literal key, which the query schema drops:
    // no filter is built from it, so the result is the unfiltered list.
    for (const query of ['industry[$ne]=Retail', 'industry[$in][]=Retail', 'search[$regex]=.*']) {
      const res = await api('get', `/companies?${query}`, admin);
      expect(res.status).toBe(200);
      expect(res.body.meta.total).toBe(all.body.meta.total);
    }
  });

  it("cannot widen a rep's lead scope with an operator", async () => {
    const otherRep = await createUserWithToken('sales_rep');
    const otherCo = await Company.create(
      companyData({ name: 'Theirs', website: 'theirs.example', assignedTo: otherRep.user._id }),
    );
    await Lead.create({
      title: 'Not yours',
      company: otherCo._id,
      assignedTo: otherRep.user._id,
      estimatedValue: 1,
    });
    const res = await api('get', '/leads?assignedTo[$ne]=x&status[$exists]=true', rep);
    expect(res.status).toBe(200);
    expect(res.body.data.map((l) => l.title)).toEqual(['ERP rollout']);
  });

  it('refuses an operator in place of an id', async () => {
    const res = await api('get', `/companies/${encodeURIComponent('{"$ne":null}')}`, admin);
    expect(res.status).toBe(400);
  });

  it('refuses operators in a tracking event', async () => {
    const res = await request(app)
      .post('/api/activities')
      .set('X-Site-Key', process.env.TRACKING_SITE_KEY)
      .send({ visitorId: { $ne: null }, sessionId: { $ne: null }, eventType: 'homepage_visit' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });
});

/** Every key, at any depth, of a JSON value. */
function keysOf(value, found = new Set()) {
  if (Array.isArray(value)) value.forEach((v) => keysOf(v, found));
  else if (value && typeof value === 'object') {
    for (const [k, v] of Object.entries(value)) {
      found.add(k);
      keysOf(v, found);
    }
  }
  return found;
}

describe('no sensitive fields in responses (NFR-04)', () => {
  const SENSITIVE = ['password', 'tokenVersion'];

  it('never returns a password hash or token version, populated users included', async () => {
    const register = await api('post', '/auth/register', null, {
      name: 'New Person',
      email: 'new.person@marketpulse.test',
      password: TEST_PASSWORD,
    });
    const login = await api('post', '/auth/login', null, {
      email: rep.user.email,
      password: TEST_PASSWORD,
    });
    expect(register.status).toBe(201);
    expect(login.status).toBe(200);

    const reads = await Promise.all([
      api('get', '/auth/me', rep),
      api('put', '/users/me', rep, { phone: '+91 98765 43210' }),
      api('get', '/users', admin),
      api('get', `/users/${rep.user._id}`, admin),
      api('post', '/users', admin, {
        name: 'Made By Admin',
        email: 'made@marketpulse.test',
        password: TEST_PASSWORD,
        role: 'sales_rep',
      }),
      api('get', '/companies', admin),
      api('get', `/companies/${company._id}`, admin),
      api('get', '/contacts', admin),
      api('get', '/leads', manager),
      api('get', `/leads/${lead._id}`, manager),
      api('get', '/tasks', manager),
      api('get', `/tasks/${task._id}`, rep),
      api('get', '/notifications', rep),
      api('get', '/campaigns', marketing),
      api('get', `/campaigns/${campaign._id}`, marketing),
      api('get', `/campaigns/${campaign._id}/accounts`, marketing),
      api('get', `/activities?companyId=${company._id}`, admin),
      api('get', '/analytics/dashboard', admin),
    ]);

    for (const res of [register, login, ...reads]) {
      expect(res.status).toBeLessThan(300);
      const keys = keysOf(res.body);
      for (const key of SENSITIVE) {
        expect({ url: res.req.path, has: keys.has(key) }).toEqual({
          url: res.req.path,
          has: false,
        });
      }
    }
    // Populated people carry a name, never their credentials.
    const detail = reads[9].body.data;
    expect(detail.assignedTo).toMatchObject({ name: rep.user.name });
    expect(detail.notes[0].author).toMatchObject({ name: manager.user.name });
  });

  it('gives the same answer for an unknown email and a wrong password', async () => {
    const unknown = await api('post', '/auth/login', null, {
      email: 'nobody@marketpulse.test',
      password: TEST_PASSWORD,
    });
    const wrong = await api('post', '/auth/login', null, {
      email: rep.user.email,
      password: 'WrongPass1',
    });
    expect(unknown.status).toBe(401);
    expect(wrong.status).toBe(401);
    expect(unknown.body.error).toEqual(wrong.body.error);
  });
});

describe('rate limits are wired onto the public routes', () => {
  const chainOf = (router, path) =>
    router.stack.find((layer) => layer.route?.path === path).route.stack.map((l) => l.handle);

  it('puts the login limiter before validation on POST /auth/login', () => {
    const chain = chainOf(authRoutes, '/login');
    expect(chain[0]).toBe(loginLimiter);
  });

  it('puts the tracking limiter on both tracking endpoints', () => {
    expect(chainOf(activityRoutes, '/')).toContain(trackingLimiter);
    expect(chainOf(activityRoutes, '/identify')).toContain(trackingLimiter);
  });
});
