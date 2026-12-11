import { rateLimit } from 'express-rate-limit';
import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';

const FIFTEEN_MINUTES = 15 * 60 * 1000;
const ONE_MINUTE = 60 * 1000;

/** Builds a per-IP limiter whose 429 response goes through errorHandler. */
export function createRateLimiter({ windowMs, limit, message, skip, skipSuccessfulRequests }) {
  return rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    skip,
    skipSuccessfulRequests,
    handler: (_req, _res, next) => next(ApiError.tooManyRequests(message)),
  });
}

// The shared limiters are off under NODE_ENV=test so suites can call these routes freely;
// the limiter behaviour itself is tested through createRateLimiter.
const skipInTests = () => env.NODE_ENV === 'test';

/**
 * POST /api/auth/login — slows down password guessing (docs/architecture.md §7.1).
 * Only failed attempts count, so normal users are never locked out by logging in often.
 */
export const loginLimiter = createRateLimiter({
  windowMs: FIFTEEN_MINUTES,
  limit: 10,
  message: 'Too many failed login attempts. Please try again in 15 minutes.',
  skip: skipInTests,
  skipSuccessfulRequests: true,
});

/** Public tracking endpoints used by the demo site. */
export const trackingLimiter = createRateLimiter({
  windowMs: ONE_MINUTE,
  limit: 120,
  message: 'Too many tracking events. Please slow down.',
  skip: skipInTests,
});
