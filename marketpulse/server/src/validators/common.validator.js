import { z } from 'zod';

// Building blocks shared by every module's validators.

export const objectId = z.string().regex(/^[0-9a-f]{24}$/i, 'must be a valid id');

export const idParams = z.strictObject({ id: objectId });

export const email = z
  .string()
  .trim()
  .toLowerCase()
  .max(254)
  .pipe(z.email('must be a valid email address'));

// bcrypt only uses the first 72 bytes, so longer passwords are rejected rather than truncated.
export const password = z
  .string()
  .min(8, 'must be at least 8 characters')
  .max(72, 'must be at most 72 characters')
  .regex(/[A-Za-z]/, 'must contain a letter')
  .regex(/[0-9]/, 'must contain a number');

export const personName = z
  .string()
  .trim()
  .min(2, 'must be at least 2 characters')
  .max(100, 'must be at most 100 characters');

export const phone = z
  .string()
  .trim()
  .regex(/^\+?[0-9 ()-]{6,20}$/, 'must be a valid phone number');

export const pageParams = {
  page: z.coerce.number().int().positive().optional(),
  limit: z.coerce.number().int().positive().max(100).optional(),
};
