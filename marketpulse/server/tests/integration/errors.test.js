import express from 'express';
import mongoose from 'mongoose';
import request from 'supertest';
import { z } from 'zod';
import { validate } from '../../src/middleware/validate.js';
import { notFound } from '../../src/middleware/notFound.js';
import { errorHandler } from '../../src/middleware/errorHandler.js';
import { ApiError } from '../../src/utils/ApiError.js';

// A test-only app that exercises validate + errorHandler with every error type
// (task-01 "use a test-only router to trigger each error type").
const RequiredName = mongoose.model(
  'ErrorsTestRequiredName',
  new mongoose.Schema({ name: { type: String, required: true } }),
);

function buildTestApp() {
  const app = express();
  app.use(express.json({ limit: '1kb' }));

  app.post(
    '/validated/:id',
    validate({
      params: z.object({ id: z.string().regex(/^[0-9a-f]{24}$/, 'must be a valid id') }),
      query: z.object({ page: z.coerce.number().int().positive().default(1) }),
      body: z.object({ email: z.email(), age: z.coerce.number().int().min(18) }),
    }),
    (req, res) =>
      res.json({ body: req.body, params: req.validatedParams, query: req.validatedQuery }),
  );

  app.get('/api-error', () => {
    throw ApiError.conflict('Company already exists');
  });
  app.get('/cast-error', () => {
    throw new mongoose.Error.CastError('ObjectId', 'abc', '_id');
  });
  app.get('/mongoose-validation', async () => {
    await new RequiredName({}).validate();
  });
  app.get('/duplicate-key', () => {
    const error = new Error('E11000 duplicate key error');
    error.code = 11000;
    error.keyValue = { email: 'person@example.com' };
    throw error;
  });
  app.get('/jwt-expired', () => {
    const error = new Error('jwt expired');
    error.name = 'TokenExpiredError';
    throw error;
  });
  app.get('/async-unexpected', async () => {
    throw new Error('database password is hunter2');
  });

  app.use(notFound);
  app.use(errorHandler);
  return app;
}

const app = buildTestApp();
const VALID_ID = '64b7f1f1f1f1f1f1f1f1f1f1';

describe('validate middleware', () => {
  it('passes parsed, coerced values to the handler and strips unknown fields', async () => {
    const res = await request(app)
      .post(`/validated/${VALID_ID}?page=2`)
      .send({ email: 'a@b.com', age: '21', role: 'admin' });

    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      body: { email: 'a@b.com', age: 21 },
      params: { id: VALID_ID },
      query: { page: 2 },
    });
  });

  it('returns 400 VALIDATION_ERROR with every invalid field', async () => {
    const res = await request(app)
      .post('/validated/not-an-id?page=0')
      .send({ email: 'nope', age: 12 });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    const fields = res.body.error.details.map((d) => `${d.location}.${d.field}`).sort();
    expect(fields).toEqual(['body.age', 'body.email', 'params.id', 'query.page']);
  });
});

describe('errorHandler', () => {
  it.each([
    ['/api-error', 409, 'CONFLICT'],
    ['/cast-error', 400, 'INVALID_ID'],
    ['/mongoose-validation', 400, 'VALIDATION_ERROR'],
    ['/duplicate-key', 409, 'DUPLICATE_KEY'],
    ['/jwt-expired', 401, 'TOKEN_EXPIRED'],
    ['/no-such-route', 404, 'NOT_FOUND'],
  ])('GET %s → %i %s', async (path, status, code) => {
    const res = await request(app).get(path);
    expect(res.status).toBe(status);
    expect(res.body).toMatchObject({ success: false, error: { code } });
  });

  it('never echoes the duplicate value back', async () => {
    const res = await request(app).get('/duplicate-key');
    expect(JSON.stringify(res.body)).not.toContain('person@example.com');
    expect(res.body.error.details).toEqual([{ field: 'email', message: 'must be unique' }]);
  });

  it('turns unexpected (async) errors into a generic 500 without leaking details', async () => {
    const res = await request(app).get('/async-unexpected');
    expect(res.status).toBe(500);
    expect(res.body.error.code).toBe('INTERNAL_ERROR');
    expect(JSON.stringify(res.body)).not.toMatch(/hunter2|stack|at /);
  });

  it('rejects malformed JSON with 400 INVALID_JSON', async () => {
    const res = await request(app)
      .post(`/validated/${VALID_ID}`)
      .set('Content-Type', 'application/json')
      .send('{"email": ');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_JSON');
  });

  it('rejects oversized bodies with 413 PAYLOAD_TOO_LARGE', async () => {
    const res = await request(app)
      .post(`/validated/${VALID_ID}`)
      .send({ email: 'a@b.com', age: 30, padding: 'x'.repeat(2000) });
    expect(res.status).toBe(413);
    expect(res.body.error.code).toBe('PAYLOAD_TOO_LARGE');
  });
});
