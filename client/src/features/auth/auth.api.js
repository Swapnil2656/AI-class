import { apiClient } from '../../lib/apiClient.js';

export async function login(credentials) {
  const { data } = await apiClient.post('/auth/login', credentials);
  return data; // { token, user }
}

export async function register(details) {
  const { data } = await apiClient.post('/auth/register', details);
  return data; // { token, user }
}

export async function fetchCurrentUser() {
  const { data } = await apiClient.get('/auth/me');
  return data;
}

export async function changePassword(body) {
  const { data } = await apiClient.put('/auth/password', body);
  return data; // { token, user }
}
