import { apiClient } from '../../lib/apiClient.js';

export async function listCompanies(params) {
  const { data, meta } = await apiClient.get('/companies', { params });
  return { items: data, meta };
}

export async function getCompanyFilters() {
  const { data } = await apiClient.get('/companies/filters');
  return data;
}

export async function getCompany(id) {
  const { data } = await apiClient.get(`/companies/${id}`);
  return data;
}

export async function createCompany(body) {
  const { data } = await apiClient.post('/companies', body);
  return data;
}

export async function updateCompany(id, body) {
  const { data } = await apiClient.put(`/companies/${id}`, body);
  return data;
}

export async function archiveCompany(id) {
  const { data } = await apiClient.delete(`/companies/${id}`);
  return data;
}
