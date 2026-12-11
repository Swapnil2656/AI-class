import * as userService from '../services/user.service.js';
import { created, ok } from '../utils/apiResponse.js';

export async function list(req, res) {
  const { users, meta } = await userService.listUsers(req.user, req.validatedQuery);
  return ok(res, users, meta);
}

export async function create(req, res) {
  return created(res, await userService.createUser(req.body));
}

export async function getById(req, res) {
  return ok(res, await userService.getUser(req.validatedParams.id));
}

export async function update(req, res) {
  return ok(res, await userService.updateUser(req.user, req.validatedParams.id, req.body));
}

export async function deactivate(req, res) {
  return ok(res, await userService.deactivateUser(req.user, req.validatedParams.id));
}

export async function updateMe(req, res) {
  return ok(res, await userService.updateProfile(req.user, req.body));
}
