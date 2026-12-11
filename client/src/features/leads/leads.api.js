import { apiClient } from '../../lib/apiClient.js';

export async function listLeads(params) {
  const { data, meta } = await apiClient.get('/leads', { params });
  return { items: data, meta };
}

export async function getLead(id) {
  const { data } = await apiClient.get(`/leads/${id}`);
  return data;
}

export async function createLead(body) {
  const { data } = await apiClient.post('/leads', body);
  return data;
}

export async function updateLead(id, body) {
  const { data } = await apiClient.put(`/leads/${id}`, body);
  return data;
}

export async function addLeadNote(id, text) {
  const { data } = await apiClient.post(`/leads/${id}/notes`, { text });
  return data;
}

export async function deleteLead(id) {
  const { data } = await apiClient.delete(`/leads/${id}`);
  return data;
}
