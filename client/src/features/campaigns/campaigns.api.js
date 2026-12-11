import { apiClient } from '../../lib/apiClient.js';

export async function listCampaigns(params) {
  const { data, meta } = await apiClient.get('/campaigns', { params });
  return { items: data, meta };
}

export async function getCampaign(id) {
  const { data } = await apiClient.get(`/campaigns/${id}`);
  return data;
}

export async function createCampaign(body) {
  const { data } = await apiClient.post('/campaigns', body);
  return data;
}

export async function updateCampaign(id, body) {
  const { data } = await apiClient.put(`/campaigns/${id}`, body);
  return data;
}

export async function archiveCampaign(id) {
  const { data } = await apiClient.delete(`/campaigns/${id}`);
  return data;
}

export async function listMatchingCompanies(id, params) {
  const { data, meta } = await apiClient.get(`/campaigns/${id}/matching-companies`, { params });
  return { items: data, meta };
}

export async function listAccounts(id, params) {
  const { data, meta } = await apiClient.get(`/campaigns/${id}/accounts`, { params });
  return { items: data, meta };
}

export async function addAccounts(id, companyIds) {
  const { data } = await apiClient.post(`/campaigns/${id}/accounts`, { companyIds });
  return data;
}

export async function removeAccount(id, companyId) {
  const { data } = await apiClient.delete(`/campaigns/${id}/accounts/${companyId}`);
  return data;
}
