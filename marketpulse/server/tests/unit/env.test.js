import { parseEnv } from '../../src/config/env.js';

const valid = {
  NODE_ENV: 'development',
  PORT: '5000',
  MONGODB_URI: 'mongodb://127.0.0.1:27017/marketpulse',
  JWT_SECRET: 'a-development-secret-that-is-long-enough-123',
  CLIENT_URL: 'http://localhost:5173',
  DEMO_SITE_URL: 'http://localhost:3000',
  TRACKING_SITE_KEY: 'site-key',
};

describe('parseEnv', () => {
  it('accepts valid values, coerces PORT and applies defaults', () => {
    const env = parseEnv(valid);
    expect(env.PORT).toBe(5000);
    expect(env.JWT_EXPIRES_IN).toBe('8h');
    expect(Object.isFrozen(env)).toBe(true);
  });

  it('reports a missing JWT_SECRET clearly', () => {
    const { JWT_SECRET: _omit, ...withoutSecret } = valid;
    expect(() => parseEnv(withoutSecret)).toThrow(/JWT_SECRET is required/);
  });

  it('rejects a short JWT_SECRET', () => {
    expect(() => parseEnv({ ...valid, JWT_SECRET: 'short' })).toThrow(
      /JWT_SECRET must be at least 32/,
    );
  });

  it('lists every problem at once', () => {
    expect(() => parseEnv({ ...valid, MONGODB_URI: undefined, CLIENT_URL: 'not-a-url' })).toThrow(
      /MONGODB_URI is required[\s\S]*CLIENT_URL must be a valid URL/,
    );
  });

  it('rejects an unknown NODE_ENV', () => {
    expect(() => parseEnv({ ...valid, NODE_ENV: 'staging' })).toThrow(/NODE_ENV/);
  });
});
