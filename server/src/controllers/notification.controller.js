import * as notificationService from '../services/notification.service.js';
import { ok } from '../utils/apiResponse.js';

export async function list(req, res) {
  const { notifications, meta } = await notificationService.listNotifications(
    req.user,
    req.validatedQuery,
  );
  return ok(res, notifications, meta);
}

export async function markRead(req, res) {
  return ok(res, await notificationService.markRead(req.user, req.validatedParams.id));
}

export async function markAllRead(req, res) {
  return ok(res, await notificationService.markAllRead(req.user));
}
