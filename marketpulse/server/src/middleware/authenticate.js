import { authenticateToken } from '../services/auth.service.js';
import { ApiError } from '../utils/ApiError.js';

/** Requires "Authorization: Bearer <token>" and sets req.user to the current user document. */
export async function authenticate(req, _res, next) {
  const [scheme, token] = req.get('authorization')?.split(' ') ?? [];
  if (scheme !== 'Bearer' || !token) throw ApiError.unauthorized('Authentication required');

  req.user = await authenticateToken(token);
  next();
}
