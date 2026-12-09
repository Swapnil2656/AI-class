import { z } from 'zod';
import { email, password, personName } from './common.validator.js';

// Strict: any extra field (e.g. "role") is rejected, so self-registration can never pick a role.
export const registerSchema = z.strictObject({ name: personName, email, password });

// No password policy on login: old passwords must still be checkable.
export const loginSchema = z.strictObject({
  email,
  password: z.string().min(1, 'is required').max(200),
});

export const changePasswordSchema = z
  .strictObject({
    currentPassword: z.string().min(1, 'is required').max(200),
    newPassword: password,
  })
  .refine((body) => body.newPassword !== body.currentPassword, {
    path: ['newPassword'],
    message: 'must be different from the current password',
  });
