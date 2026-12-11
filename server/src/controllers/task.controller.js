import * as taskService from '../services/task.service.js';
import { created, ok } from '../utils/apiResponse.js';

export async function list(req, res) {
  const { tasks, meta } = await taskService.listTasks(req.user, req.validatedQuery);
  return ok(res, tasks, meta);
}

export async function getById(req, res) {
  return ok(res, await taskService.getTask(req.user, req.validatedParams.id));
}

export async function create(req, res) {
  return created(res, await taskService.createTask(req.user, req.body));
}

export async function update(req, res) {
  return ok(res, await taskService.updateTask(req.user, req.validatedParams.id, req.body));
}

export async function remove(req, res) {
  return ok(res, await taskService.deleteTask(req.user, req.validatedParams.id));
}
