import { isDBConnected } from '../config/db.js';
import { ok } from '../utils/apiResponse.js';

/** GET /api/health — liveness check used locally and by the hosting provider (Task 13). */
export function getHealth(_req, res) {
  return ok(res, {
    status: 'ok',
    database: isDBConnected() ? 'connected' : 'disconnected',
    uptimeSeconds: Math.round(process.uptime()),
  });
}
