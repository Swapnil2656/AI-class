import { apiClient } from '../../lib/apiClient.js';

export async function getDashboard() {
  const { data } = await apiClient.get('/analytics/dashboard');
  return data;
}
