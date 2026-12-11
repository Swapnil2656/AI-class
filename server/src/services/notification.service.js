import mongoose from 'mongoose';
import { Notification, User } from '../models/index.js';
import { emitToUser } from '../sockets/index.js';
import { ApiError } from '../utils/ApiError.js';
import { ROLES } from '../utils/constants.js';
import { logger } from '../utils/logger.js';
import { buildMeta, parsePagination } from '../utils/pagination.js';

// The only place notifications are created (architecture §5.6, Task 10 constraint).
// Every trigger calls notify(); it saves first and emits second, so a user who is offline
// still finds the notification on the Notifications page.

const { trusted } = mongoose;

export const NOTIFICATION_EVENT = 'notification:new';

/** Ids of every active Sales Manager (fallback recipients for unassigned records). */
export function salesManagerIds() {
  return User.distinct('_id', { role: ROLES.SALES_MANAGER, isActive: true });
}

/**
 * Saves one notification per recipient, then emits `notification:new` to each recipient's room.
 * - Recipients are de-duplicated; inactive or unknown users are skipped.
 * - `dedupeKey` (e.g. `task:<id>:due-soon`) is stored per recipient (`<key>:<userId>`); a
 *   notification whose key already exists is skipped, so retries and repeated job runs send it once.
 * - A failure is logged and never thrown: the change that caused the notification is already saved.
 * @returns {Promise<object[]>} the notifications that were created
 */
export async function notify({
  recipients,
  type,
  title,
  message,
  entityType,
  entityId,
  dedupeKey,
}) {
  const wanted = [...new Set(recipients.filter(Boolean).map(String))];
  if (wanted.length === 0) return [];

  const created = [];
  try {
    const active = await User.distinct('_id', { _id: trusted({ $in: wanted }), isActive: true });
    for (const recipient of active.map(String)) {
      const doc = await saveOnce({
        recipient,
        type,
        title,
        message,
        entityType,
        entityId,
        dedupeKey: dedupeKey ? `${dedupeKey}:${recipient}` : undefined,
      });
      if (!doc) continue;
      emitToUser(recipient, NOTIFICATION_EVENT, doc.toJSON());
      created.push(doc);
    }
  } catch (error) {
    logger.error(`Notification "${type}" failed:`, error.message);
  }
  return created;
}

async function saveOnce(data) {
  try {
    return await Notification.create(data);
  } catch (error) {
    if (error?.code === 11000) return null; // Already sent (same dedupeKey).
    throw error;
  }
}

export async function listNotifications(user, query) {
  const own = { recipient: user._id };
  const filter = query.unread ? { ...own, read: false } : own;
  const { page, limit, skip } = parsePagination(query);
  const [notifications, total, unreadCount] = await Promise.all([
    Notification.find(filter).sort({ createdAt: -1, _id: -1 }).skip(skip).limit(limit).lean(),
    Notification.countDocuments(filter),
    Notification.countDocuments({ ...own, read: false }),
  ]);
  return { notifications, meta: { ...buildMeta(total, page, limit), unreadCount } };
}

/** Marks one of the user's own notifications as read. Someone else's → 404. */
export async function markRead(user, id) {
  const notification = await Notification.findOne({ _id: id, recipient: user._id });
  if (!notification) throw ApiError.notFound('Notification not found');
  if (!notification.read) {
    notification.read = true;
    notification.readAt = new Date();
    await notification.save();
  }
  return notification;
}

export async function markAllRead(user) {
  const { modifiedCount } = await Notification.updateMany(
    { recipient: user._id, read: false },
    { read: true, readAt: new Date() },
  );
  return { updated: modifiedCount };
}
