import { apiClient } from '../../lib/apiClient.js';

export async function listUsers(params) {
  const { data, meta } = await apiClient.get('/users', { params });
  return { items: data, meta };
}

export async function createUser(body) {
  const { data } = await apiClient.post('/users', body);
  return data;
}

export async function updateUser(id, body) {
  const { data } = await apiClient.put(`/users/${id}`, body);
  return data;
}

export async function deactivateUser(id) {
  const { data } = await apiClient.delete(`/users/${id}`);
  return data;
}

export async function updateMyProfile(body) {
  const { data } = await apiClient.put('/users/me', body);
  return data;
}
