import { z } from 'zod';
import { phoneField } from '../users/users.schemas.js';

const namePart = (label) =>
  z
    .string()
    .trim()
    .min(1, `${label} is required`)
    .max(60, `${label} must be at most 60 characters`);

const contactFields = {
  firstName: namePart('First name'),
  lastName: namePart('Last name'),
  email: z.string().trim().min(1, 'Email is required').pipe(z.email('Enter a valid email')),
  phone: phoneField,
  designation: z.string().trim().max(100, 'Designation must be at most 100 characters'),
};

// A contact's company is fixed once created (leads rely on it), so only new contacts pick one.
export const editContactSchema = z.object(contactFields);
export const createContactSchema = z.object({
  ...contactFields,
  company: z
    .object({ _id: z.string(), name: z.string() })
    .nullable()
    .refine(Boolean, 'Choose a company'),
});

/** Empty optional fields mean "none"; the company is only sent when creating. */
export const toContactBody = ({ company, phone, designation, ...values }, { isEdit }) => ({
  ...values,
  phone: phone || null,
  designation: designation || null,
  ...(isEdit ? {} : { company: company?._id }),
});
