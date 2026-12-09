import { z } from 'zod';
import { email, objectId, pageParams, phone } from './common.validator.js';

const notEmpty = (body) => Object.keys(body).length > 0;
const NOTHING_TO_UPDATE = { message: 'provide at least one field to update' };

export const CONTACT_SORT_FIELDS = [
  'lastName',
  '-lastName',
  'firstName',
  '-firstName',
  'createdAt',
  '-createdAt',
];

const namePart = z.string().trim().min(1, 'is required').max(60, 'must be at most 60 characters');
const optionalText = (max) => z.string().trim().max(max, `must be at most ${max} characters`);

const contactFields = {
  firstName: namePart,
  lastName: namePart,
  email,
  phone: phone.nullable().optional(),
  designation: optionalText(100).nullable().optional(),
};

export const listContactsQuery = z.object({
  companyId: objectId.optional(),
  search: z.string().trim().max(100).optional(),
  sort: z.enum(CONTACT_SORT_FIELDS).optional(),
  ...pageParams,
});

export const createContactSchema = z.strictObject({ ...contactFields, company: objectId });

// The company cannot change: leads link a contact to its company (Task 06 rule 3).
export const updateContactSchema = z
  .strictObject({
    firstName: namePart.optional(),
    lastName: namePart.optional(),
    email: email.optional(),
    phone: contactFields.phone,
    designation: contactFields.designation,
  })
  .refine(notEmpty, NOTHING_TO_UPDATE);
