import * as analyticsService from '../services/analytics.service.js';
import { ok } from '../utils/apiResponse.js';

export async function dashboard(req, res) {
  return ok(res, await analyticsService.getDashboard(req.user));
}
