import { createHash, timingSafeEqual } from 'node:crypto';
import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';

const digest = (value) => createHash('sha256').update(String(value)).digest();
const expected = digest(env.TRACKING_SITE_KEY);

/**
 * Public tracking endpoints (architecture ADR-09): the demo site sends its site key in the
 * X-Site-Key header instead of a JWT. The key is public, so this only keeps out casual
 * traffic; rate limiting, CORS and strict validation do the rest. Missing or wrong key → 401.
 */
export function trackingKey(req, _res, next) {
  const key = req.get('X-Site-Key');
  // Hashing both sides gives equal-length buffers, so the comparison takes constant time.
  if (!key || !timingSafeEqual(digest(key), expected)) {
    throw ApiError.unauthorized('A valid site key is required');
  }
  next();
}
