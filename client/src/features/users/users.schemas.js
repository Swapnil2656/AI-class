import { z } from 'zod';
import { ROLE_VALUES } from '../../constants/roles.js';
import { newPassword, personName } from '../auth/auth.schemas.js';

// Empty phone means "no phone"; otherwise the same format the server accepts.
export const phoneField = z
  .string()
  .trim()
  .refine((v) => v === '' || /^\+?[0-9 ()-]{6,20}$/.test(v), 'Enter a valid phone number');

export const createUserSchema = z.object({
  name: personName,
  email: z.string().trim().min(1, 'Email is required').pipe(z.email('Enter a valid email')),
  password: newPassword,
  role: z.enum(ROLE_VALUES, 'Choose a role'),
  manager: z.string(),
  phone: phoneField,
});

export const editUserSchema = z.object({
  name: personName,
  role: z.enum(ROLE_VALUES, 'Choose a role'),
  manager: z.string(),
  phone: phoneField,
});

export const profileSchema = z.object({ name: personName, phone: phoneField });
