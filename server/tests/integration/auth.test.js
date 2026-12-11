import jwt from 'jsonwebtoken';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import { User } from '../../src/models/index.js';
import { useTestDatabase } from '../helpers/db.js';
import { bearer, createUserWithToken, TEST_PASSWORD } from '../helpers/auth.js';

useTestDatabase();
const app = createApp();
const SECRET = process.env.JWT_SECRET;

const registration = (overrides = {}) => ({
  name: 'Nikita Sharma',
  email: 'nikita@marketpulse.test',
  password: 'StrongPass1',
  ...overrides,
});

const expectNoPassword = (res) => {
  expect(JSON.stringify(res.body)).not.toMatch(/password|tokenVersion|\$2b\$/i);
};

describe('POST /api/auth/register', () => {
  it('creates a sales rep and returns a token without the password', async () => {
    const res = await request(app).post('/api/auth/register').send(registration());

    expect(res.status).toBe(201);
    expect(res.body.data.token).toEqual(expect.any(String));
    expect(res.body.data.user).toMatchObject({
      name: 'Nikita Sharma',
      email: 'nikita@marketpulse.test',
      role: 'sales_rep',
      isActive: true,
    });
    expectNoPassword(res);
  });

  it('rejects a duplicate email (case-insensitive) with 409', async () => {
    await request(app).post('/api/auth/register').send(registration());
    const res = await request(app)
      .post('/api/auth/register')
      .send(registration({ email: 'NIKITA@marketpulse.test' }));
    expect(res.status).toBe(409);
    expect(res.body.error.details).toEqual([{ field: 'email', message: 'is already registered' }]);
  });

  it('rejects role in the body with 400 and creates nobody', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send(registration({ role: 'admin' }));
    expect(res.status).toBe(400);
    expect(res.body.error.details).toEqual([
      { location: 'body', field: 'role', message: 'is not allowed' },
    ]);
    expect(await User.countDocuments()).toBe(0);
  });

  it.each([
    ['short', 'must be at least 8 characters'],
    ['onlyletters', 'must contain a number'],
    ['12345678', 'must contain a letter'],
  ])('rejects the weak password %p', async (password, message) => {
    const res = await request(app).post('/api/auth/register').send(registration({ password }));
    expect(res.status).toBe(400);
    expect(res.body.error.details).toContainEqual({ location: 'body', field: 'password', message });
  });
});

describe('POST /api/auth/login', () => {
  it('returns a token and the user for correct credentials', async () => {
    const { user } = await createUserWithToken('admin');
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: user.email.toUpperCase(), password: TEST_PASSWORD });

    expect(res.status).toBe(200);
    expect(jwt.verify(res.body.data.token, SECRET)).toMatchObject({
      sub: user._id.toString(),
      role: 'admin',
      tv: 0,
    });
    expect(res.body.data.user.email).toBe(user.email);
    expectNoPassword(res);
  });

  it('gives the same 401 for a wrong password and an unknown email', async () => {
    const { user } = await createUserWithToken('sales_rep');
    const wrongPassword = await request(app)
      .post('/api/auth/login')
      .send({ email: user.email, password: 'WrongPass9' });
    const unknownEmail = await request(app)
      .post('/api/auth/login')
      .send({ email: 'nobody@marketpulse.test', password: 'WrongPass9' });

    expect(wrongPassword.status).toBe(401);
    expect(unknownEmail.status).toBe(401);
    expect(wrongPassword.body).toEqual(unknownEmail.body);
    expect(wrongPassword.body.error.message).toBe('Invalid email or password');
  });

  it('returns 403 for a deactivated user with the right password', async () => {
    const { user } = await createUserWithToken('sales_rep', { isActive: false });
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: user.email, password: TEST_PASSWORD });
    expect(res.status).toBe(403);
  });

  it('returns 400 when fields are missing', async () => {
    const res = await request(app).post('/api/auth/login').send({});
    expect(res.status).toBe(400);
  });
});

describe('GET /api/auth/me and token checks', () => {
  it('returns the current user for a valid token', async () => {
    const { user, token } = await createUserWithToken('marketing_manager');
    const res = await request(app).get('/api/auth/me').set(bearer(token));
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ _id: user._id.toString(), role: 'marketing_manager' });
    expectNoPassword(res);
  });

  it('rejects a missing token or a non-Bearer header with 401', async () => {
    expect((await request(app).get('/api/auth/me')).status).toBe(401);
    const basic = await request(app).get('/api/auth/me').set('Authorization', 'Basic abc');
    expect(basic.status).toBe(401);
  });

  it('rejects a tampered or wrongly signed token with 401 INVALID_TOKEN', async () => {
    const { user, token } = await createUserWithToken('sales_rep');
    const tampered = `${token.slice(0, -2)}xx`;
    const forged = jwt.sign({ role: 'admin', tv: 0 }, 'some-other-secret-of-at-least-32-chars', {
      subject: user._id.toString(),
    });

    for (const bad of [tampered, forged, 'not-a-jwt']) {
      const res = await request(app).get('/api/auth/me').set(bearer(bad));
      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('INVALID_TOKEN');
    }
  });

  it('rejects an expired token with 401 TOKEN_EXPIRED', async () => {
    const { user } = await createUserWithToken('sales_rep');
    const expired = jwt.sign(
      { role: user.role, tv: 0, exp: Math.floor(Date.now() / 1000) - 60 },
      SECRET,
      { subject: user._id.toString() },
    );
    const res = await request(app).get('/api/auth/me').set(bearer(expired));
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('TOKEN_EXPIRED');
  });

  it('rejects tokens of deleted or deactivated users', async () => {
    const { user, token } = await createUserWithToken('sales_rep');
    await User.updateOne({ _id: user._id }, { isActive: false });
    const inactive = await request(app).get('/api/auth/me').set(bearer(token));
    expect(inactive.status).toBe(401);
    expect(inactive.body.error.code).toBe('SESSION_INVALID');

    await User.deleteOne({ _id: user._id });
    expect((await request(app).get('/api/auth/me').set(bearer(token))).status).toBe(401);
  });
});

describe('PUT /api/auth/password', () => {
  it('changes the password, returns a new token and invalidates the old one', async () => {
    const { user, token } = await createUserWithToken('sales_rep');
    const res = await request(app)
      .put('/api/auth/password')
      .set(bearer(token))
      .send({ currentPassword: TEST_PASSWORD, newPassword: 'NewPassword9' });

    expect(res.status).toBe(200);
    const newToken = res.body.data.token;
    expectNoPassword(res);

    expect((await request(app).get('/api/auth/me').set(bearer(token))).status).toBe(401);
    expect((await request(app).get('/api/auth/me').set(bearer(newToken))).status).toBe(200);

    const oldLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: user.email, password: TEST_PASSWORD });
    expect(oldLogin.status).toBe(401);
    const newLogin = await request(app)
      .post('/api/auth/login')
      .send({ email: user.email, password: 'NewPassword9' });
    expect(newLogin.status).toBe(200);
  });

  it('rejects a wrong current password, a weak or unchanged new password', async () => {
    const { token } = await createUserWithToken('sales_rep');
    const send = (body) => request(app).put('/api/auth/password').set(bearer(token)).send(body);

    const wrong = await send({ currentPassword: 'Wrong1234', newPassword: 'NewPassword9' });
    expect(wrong.status).toBe(400);
    expect(wrong.body.error.details).toEqual([
      { field: 'currentPassword', message: 'is incorrect' },
    ]);

    expect((await send({ currentPassword: TEST_PASSWORD, newPassword: 'weak' })).status).toBe(400);
    expect(
      (await send({ currentPassword: TEST_PASSWORD, newPassword: TEST_PASSWORD })).status,
    ).toBe(400);
  });

  it('requires authentication', async () => {
    const res = await request(app)
      .put('/api/auth/password')
      .send({ currentPassword: 'x', newPassword: 'NewPassword9' });
    expect(res.status).toBe(401);
  });
});
