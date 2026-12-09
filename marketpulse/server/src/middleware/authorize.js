import { ApiError } from '../utils/ApiError.js';

/** Role check (architecture §1.7 layer 1). Use after authenticate: authorize(ROLES.ADMIN). */
export function authorize(...roles) {
  return (req, _res, next) => {
    if (!req.user) throw ApiError.unauthorized();
    if (!roles.includes(req.user.role)) throw ApiError.forbidden();
    next();
  };
}
