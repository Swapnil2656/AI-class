import * as authService from '../services/auth.service.js';
import { created, ok } from '../utils/apiResponse.js';

export async function register(req, res) {
  return created(res, await authService.register(req.body));
}

export async function login(req, res) {
  return ok(res, await authService.login(req.body));
}

export function me(req, res) {
  return ok(res, req.user);
}

export async function changePassword(req, res) {
  return ok(res, await authService.changePassword(req.user._id, req.body));
}
