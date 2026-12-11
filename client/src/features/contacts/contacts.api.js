import { apiClient } from '../../lib/apiClient.js';

export async function listContacts(params) {
  const { data, meta } = await apiClient.get('/contacts', { params });
  return { items: data, meta };
}

export async function createContact(body) {
  const { data } = await apiClient.post('/contacts', body);
  return data;
}

export async function updateContact(id, body) {
  const { data } = await apiClient.put(`/contacts/${id}`, body);
  return data;
}

export async function deleteContact(id) {
  const { data } = await apiClient.delete(`/contacts/${id}`);
  return data;
}
