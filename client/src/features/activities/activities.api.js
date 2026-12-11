import { apiClient } from '../../lib/apiClient.js';

export async function listActivities(params) {
  const { data, meta } = await apiClient.get('/activities', { params });
  return { items: data, meta };
}
