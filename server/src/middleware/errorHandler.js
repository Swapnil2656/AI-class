import mongoose from 'mongoose';
import { ZodError } from 'zod';
import { ApiError } from '../utils/ApiError.js';
import { logger } from '../utils/logger.js';

// The only place that turns errors into HTTP responses (docs/architecture.md §5.8, rule R8).
// Response shape: { success: false, error: { code, message, details? } }. Stack traces are
// logged on the server and never sent to clients.

function toApiError(err) {
  if (err instanceof ApiError) return err;

  if (err instanceof ZodError) {
    return ApiError.validation(
      err.issues.map((issue) => ({ field: issue.path.join('.'), message: issue.message })),
    );
  }

  if (err instanceof mongoose.Error.CastError) {
    return new ApiError(400, 'INVALID_ID', `Invalid value for ${err.path}`);
  }

  if (err instanceof mongoose.Error.ValidationError) {
    return ApiError.validation(
      Object.values(err.errors).map((e) => ({ field: e.path, message: e.message })),
    );
  }

  // Unique index violation. Only field names are returned, never the submitted values.
  if (err?.code === 11000) {
    const fields = Object.keys(err.keyValue ?? err.keyPattern ?? {});
    return new ApiError(
      409,
      'DUPLICATE_KEY',
      fields.length ? `A record with this ${fields.join(', ')} already exists` : 'Duplicate record',
      fields.map((field) => ({ field, message: 'must be unique' })),
    );
  }

  if (err?.name === 'TokenExpiredError') {
    return new ApiError(401, 'TOKEN_EXPIRED', 'Session expired, please log in again');
  }
  if (err?.name === 'JsonWebTokenError' || err?.name === 'NotBeforeError') {
    return new ApiError(401, 'INVALID_TOKEN', 'Invalid authentication token');
  }

  // Errors raised by express.json() (body-parser).
  if (err?.type === 'entity.parse.failed') {
    return new ApiError(400, 'INVALID_JSON', 'Request body is not valid JSON');
  }
  if (err?.type === 'entity.too.large') {
    return new ApiError(413, 'PAYLOAD_TOO_LARGE', 'Request body is too large');
  }

  return null;
}

// Express recognises error middleware by its four parameters, so `_next` must stay.
export function errorHandler(err, req, res, _next) {
  const apiError = toApiError(err);

  if (!apiError) {
    logger.error(`Unhandled error on ${req.method} ${req.originalUrl}`, err);
    return res.status(500).json({
      success: false,
      error: { code: 'INTERNAL_ERROR', message: 'Something went wrong. Please try again later.' },
    });
  }

  const body = { code: apiError.code, message: apiError.message };
  if (apiError.details !== undefined) body.details = apiError.details;
  return res.status(apiError.status).json({ success: false, error: body });
}
