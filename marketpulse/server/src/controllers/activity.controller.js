import * as activityService from '../services/activity.service.js';
import { created, ok } from '../utils/apiResponse.js';

export async function record(req, res) {
  const result = await activityService.record(req.body);
  // A retried event (same eventId) is not an error: 200 with duplicate: true.
  return result.duplicate ? ok(res, result) : created(res, result);
}

export async function identify(req, res) {
  return ok(res, await activityService.identify(req.body));
}

export async function list(req, res) {
  const { activities, meta } = await activityService.listActivities(req.user, req.validatedQuery);
  return ok(res, activities, meta);
}
