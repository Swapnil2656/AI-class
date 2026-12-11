import { apiClient } from '../../lib/apiClient.js';

export async function listTasks(params) {
  const { data, meta } = await apiClient.get('/tasks', { params });
  return { items: data, meta };
}

export async function createTask(body) {
  const { data } = await apiClient.post('/tasks', body);
  return data;
}

export async function updateTask(id, body) {
  const { data } = await apiClient.put(`/tasks/${id}`, body);
  return data;
}

export async function deleteTask(id) {
  const { data } = await apiClient.delete(`/tasks/${id}`);
  return data;
}
