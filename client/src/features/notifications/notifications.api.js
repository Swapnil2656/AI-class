import { apiClient } from '../../lib/apiClient.js';

/** Returns { items, meta } where meta.unreadCount counts all of the user's unread ones. */
export async function listNotifications(params) {
  const { data, meta } = await apiClient.get('/notifications', { params });
  return { items: data, meta };
}

export async function markRead(id) {
  const { data } = await apiClient.patch(`/notifications/${id}/read`);
  return data;
}

export async function markAllRead() {
  const { data } = await apiClient.patch('/notifications/read-all');
  return data;
}
