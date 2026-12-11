import express from 'express';
import request from 'supertest';
import { createRateLimiter } from '../../src/middleware/rateLimiters.js';
import { errorHandler } from '../../src/middleware/errorHandler.js';

describe('createRateLimiter', () => {
  const app = express();
  app.get(
    '/limited',
    createRateLimiter({ windowMs: 60_000, limit: 2, message: 'Slow down' }),
    (_req, res) => res.json({ success: true }),
  );
  app.use(errorHandler);

  it('allows requests up to the limit, then returns a 429 error envelope', async () => {
    expect((await request(app).get('/limited')).status).toBe(200);
    expect((await request(app).get('/limited')).status).toBe(200);

    const res = await request(app).get('/limited');
    expect(res.status).toBe(429);
    expect(res.body).toEqual({
      success: false,
      error: { code: 'RATE_LIMITED', message: 'Slow down' },
    });
    expect(res.headers).toHaveProperty('ratelimit-policy');
  });

  it('can count only failed requests (used by the login limiter)', async () => {
    const failuresOnly = express();
    failuresOnly.post(
      '/login/:outcome',
      createRateLimiter({ windowMs: 60_000, limit: 2, skipSuccessfulRequests: true }),
      (req, res) => res.status(req.params.outcome === 'ok' ? 200 : 401).json({}),
    );
    failuresOnly.use(errorHandler);

    for (let i = 0; i < 5; i += 1) {
      expect((await request(failuresOnly).post('/login/ok')).status).toBe(200);
    }
    expect((await request(failuresOnly).post('/login/bad')).status).toBe(401);
    expect((await request(failuresOnly).post('/login/bad')).status).toBe(401);
    expect((await request(failuresOnly).post('/login/ok')).status).toBe(429);
  });
});
