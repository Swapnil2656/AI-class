import { z } from 'zod';
import { ROLE_VALUES } from '../utils/constants.js';
import { email, objectId, pageParams, password, personName, phone } from './common.validator.js';

const notEmpty = (body) => Object.keys(body).length > 0;
const NOTHING_TO_UPDATE = { message: 'provide at least one field to update' };

export const USER_SORT_FIELDS = ['name', '-name', 'email', '-email', 'createdAt', '-createdAt'];

export const listUsersQuery = z.object({
  role: z.enum(ROLE_VALUES).optional(),
  isActive: z
    .enum(['true', 'false'])
    .transform((value) => value === 'true')
    .optional(),
  sort: z.enum(USER_SORT_FIELDS).optional(),
  ...pageParams,
});

export const createUserSchema = z.strictObject({
  name: personName,
  email,
  password,
  role: z.enum(ROLE_VALUES),
  manager: objectId.nullable().optional(),
  phone: phone.nullable().optional(),
});

export const updateUserSchema = z
  .strictObject({
    name: personName.optional(),
    phone: phone.nullable().optional(),
    role: z.enum(ROLE_VALUES).optional(),
    manager: objectId.nullable().optional(),
    isActive: z.boolean().optional(),
  })
  .refine(notEmpty, NOTHING_TO_UPDATE);

export const updateProfileSchema = z
  .strictObject({
    name: personName.optional(),
    phone: phone.nullable().optional(),
  })
  .refine(notEmpty, NOTHING_TO_UPDATE);
