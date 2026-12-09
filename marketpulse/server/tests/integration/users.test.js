import request from 'supertest';
import { createApp } from '../../src/app.js';
import { User } from '../../src/models/index.js';
import { useTestDatabase } from '../helpers/db.js';
import { bearer, createUserWithToken, TEST_PASSWORD } from '../helpers/auth.js';

useTestDatabase();
const app = createApp();

let admin;
let manager;
let rep;
let otherRep;
let marketing;

beforeEach(async () => {
  admin = await createUserWithToken('admin');
  manager = await createUserWithToken('sales_manager');
  rep = await createUserWithToken('sales_rep', { manager: manager.user._id });
  otherRep = await createUserWithToken('sales_rep');
  marketing = await createUserWithToken('marketing_manager');
});

const newUser = (overrides = {}) => ({
  name: 'Tara Singh',
  email: 'tara@marketpulse.test',
  password: 'Welcome123',
  role: 'sales_rep',
  ...overrides,
});

describe('GET /api/users', () => {
  it('gives Admin every user, paginated and without passwords', async () => {
    const res = await request(app)
      .get('/api/users?limit=2&sort=-createdAt')
      .set(bearer(admin.token));
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(2);
    expect(res.body.meta).toEqual({ page: 1, limit: 2, total: 5, totalPages: 3 });
    expect(JSON.stringify(res.body)).not.toMatch(/password|tokenVersion/);
  });

  it('filters by role and active flag', async () => {
    await User.updateOne({ _id: otherRep.user._id }, { isActive: false });
    const res = await request(app)
      .get('/api/users?role=sales_rep&isActive=true')
      .set(bearer(admin.token));
    expect(res.body.data.map((u) => u._id)).toEqual([rep.user._id.toString()]);
  });

  it('gives a Sales Manager only their own team', async () => {
    const res = await request(app).get('/api/users').set(bearer(manager.token));
    expect(res.status).toBe(200);
    expect(res.body.data.map((u) => u._id)).toEqual([rep.user._id.toString()]);
  });

  it('forbids Sales Reps and Marketing Managers', async () => {
    expect((await request(app).get('/api/users').set(bearer(rep.token))).status).toBe(403);
    expect((await request(app).get('/api/users').set(bearer(marketing.token))).status).toBe(403);
  });

  it('rejects an invalid role filter', async () => {
    const res = await request(app).get('/api/users?role=boss').set(bearer(admin.token));
    expect(res.status).toBe(400);
  });
});

describe('POST /api/users', () => {
  it('lets Admin create a user with any role, and that user can log in', async () => {
    const res = await request(app)
      .post('/api/users')
      .set(bearer(admin.token))
      .send(newUser({ role: 'sales_rep', manager: manager.user._id.toString() }));
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({
      role: 'sales_rep',
      manager: manager.user._id.toString(),
    });
    expect(res.body.data).not.toHaveProperty('password');

    const login = await request(app)
      .post('/api/auth/login')
      .send({ email: 'tara@marketpulse.test', password: 'Welcome123' });
    expect(login.status).toBe(200);
  });

  it.each(['sales_manager', 'sales_rep', 'marketing_manager'])(
    'returns 403 for %s',
    async (role) => {
      const actor = { sales_manager: manager, sales_rep: rep, marketing_manager: marketing }[role];
      const res = await request(app).post('/api/users').set(bearer(actor.token)).send(newUser());
      expect(res.status).toBe(403);
      expect(await User.exists({ email: 'tara@marketpulse.test' })).toBeNull();
    },
  );

  it('rejects a duplicate email, an invalid manager, and a manager on a non-rep', async () => {
    const dup = await request(app)
      .post('/api/users')
      .set(bearer(admin.token))
      .send(newUser({ email: rep.user.email }));
    expect(dup.status).toBe(409);

    const notAManager = await request(app)
      .post('/api/users')
      .set(bearer(admin.token))
      .send(newUser({ manager: otherRep.user._id.toString() }));
    expect(notAManager.status).toBe(400);
    expect(notAManager.body.error.details[0].field).toBe('manager');

    const managerOnMarketing = await request(app)
      .post('/api/users')
      .set(bearer(admin.token))
      .send(newUser({ role: 'marketing_manager', manager: manager.user._id.toString() }));
    expect(managerOnMarketing.status).toBe(400);
  });
});

describe('GET /api/users/:id', () => {
  it('returns a user to Admin, 404 when missing, 400 for a bad id', async () => {
    const found = await request(app).get(`/api/users/${rep.user._id}`).set(bearer(admin.token));
    expect(found.status).toBe(200);
    expect(found.body.data.email).toBe(rep.user.email);

    const missing = await request(app)
      .get('/api/users/64b7f1f1f1f1f1f1f1f1f1f1')
      .set(bearer(admin.token));
    expect(missing.status).toBe(404);

    const bad = await request(app).get('/api/users/not-an-id').set(bearer(admin.token));
    expect(bad.status).toBe(400);
  });

  it('is Admin only', async () => {
    const res = await request(app).get(`/api/users/${rep.user._id}`).set(bearer(manager.token));
    expect(res.status).toBe(403);
  });
});

describe('PUT /api/users/:id', () => {
  const put = (actor, id, body) =>
    request(app).put(`/api/users/${id}`).set(bearer(actor.token)).send(body);

  it('lets Admin change role and clears the manager when leaving sales_rep', async () => {
    const res = await put(admin, rep.user._id, { role: 'marketing_manager' });
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ role: 'marketing_manager', manager: null });
  });

  it('lets Admin assign a rep to a manager', async () => {
    const res = await put(admin, otherRep.user._id, { manager: manager.user._id.toString() });
    expect(res.status).toBe(200);
    expect(res.body.data.manager).toBe(manager.user._id.toString());
  });

  it('refuses to change a manager’s role while they still have a team', async () => {
    expect((await put(admin, manager.user._id, { role: 'sales_rep' })).status).toBe(409);
  });

  it('stops an Admin from deactivating or demoting themselves', async () => {
    expect((await put(admin, admin.user._id, { isActive: false })).status).toBe(400);
    expect((await put(admin, admin.user._id, { role: 'sales_rep' })).status).toBe(400);
    expect((await put(admin, admin.user._id, { name: 'Head Admin' })).status).toBe(200);
  });

  it('rejects unknown fields (email, password) and an empty body', async () => {
    expect((await put(admin, rep.user._id, { password: 'NewPass123' })).status).toBe(400);
    expect((await put(admin, rep.user._id, { email: 'x@y.test' })).status).toBe(400);
    expect((await put(admin, rep.user._id, {})).status).toBe(400);
  });

  it('is Admin only', async () => {
    expect((await put(manager, rep.user._id, { name: 'Changed' })).status).toBe(403);
  });
});

describe('DELETE /api/users/:id (deactivate)', () => {
  it('deactivates instead of deleting; the user can no longer log in or use their token', async () => {
    const res = await request(app).delete(`/api/users/${rep.user._id}`).set(bearer(admin.token));
    expect(res.status).toBe(200);
    expect(res.body.data.isActive).toBe(false);
    expect(await User.exists({ _id: rep.user._id })).not.toBeNull();

    expect((await request(app).get('/api/auth/me').set(bearer(rep.token))).status).toBe(401);
    const login = await request(app)
      .post('/api/auth/login')
      .send({ email: rep.user.email, password: TEST_PASSWORD });
    expect(login.status).toBe(403);
  });

  it('does not revive old tokens when the user is reactivated', async () => {
    await request(app).delete(`/api/users/${rep.user._id}`).set(bearer(admin.token));
    await request(app)
      .put(`/api/users/${rep.user._id}`)
      .set(bearer(admin.token))
      .send({ isActive: true });
    expect((await request(app).get('/api/auth/me').set(bearer(rep.token))).status).toBe(401);
  });

  it('is Admin only', async () => {
    const res = await request(app).delete(`/api/users/${rep.user._id}`).set(bearer(manager.token));
    expect(res.status).toBe(403);
  });
});

describe('PUT /api/users/me', () => {
  it('lets any user update their own name and phone', async () => {
    const res = await request(app)
      .put('/api/users/me')
      .set(bearer(marketing.token))
      .send({ name: 'Farhan A.', phone: '+91 98765 43210' });
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ name: 'Farhan A.', phone: '+91 98765 43210' });
  });

  it('cannot change role, email or active flag', async () => {
    for (const body of [{ role: 'admin' }, { email: 'me@x.test' }, { isActive: false }]) {
      const res = await request(app).put('/api/users/me').set(bearer(rep.token)).send(body);
      expect(res.status).toBe(400);
    }
    expect((await User.findById(rep.user._id)).role).toBe('sales_rep');
  });

  it('requires authentication', async () => {
    expect((await request(app).put('/api/users/me').send({ name: 'X Y' })).status).toBe(401);
  });
});
