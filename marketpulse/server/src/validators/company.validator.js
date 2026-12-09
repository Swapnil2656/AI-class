import { z } from 'zod';
import { COMPANY_SIZES, COMPANY_STATUSES, INTENT_LEVELS } from '../utils/constants.js';
import { normalizeDomain } from '../utils/domain.js';
import { objectId, pageParams } from './common.validator.js';

const notEmpty = (body) => Object.keys(body).length > 0;
const NOTHING_TO_UPDATE = { message: 'provide at least one field to update' };

// Spec Module 2: sort by intent score and by revenue; name and created date for convenience.
export const COMPANY_SORT_FIELDS = [
  'intentScore',
  '-intentScore',
  'annualRevenue',
  '-annualRevenue',
  'name',
  '-name',
  'createdAt',
  '-createdAt',
];

const text = (max) =>
  z
    .string()
    .trim()
    .min(2, 'must be at least 2 characters')
    .max(max, `must be at most ${max} characters`);

const website = z
  .string()
  .trim()
  .max(300, 'must be at most 300 characters')
  .refine((value) => normalizeDomain(value) !== null, 'must be a valid website address');

const companyFields = {
  name: text(150),
  website,
  industry: text(100),
  location: text(100),
  employeeCount: z.number().int('must be a whole number').min(0, 'must not be negative'),
  annualRevenue: z.number().min(0, 'must not be negative'),
  status: z.enum(COMPANY_STATUSES),
  assignedTo: objectId.nullable(),
};

// Exact-match filter values from the query string (dropdowns send the stored value).
const filterValue = z.string().trim().min(1).max(100);

export const listCompaniesQuery = z.object({
  search: z.string().trim().max(100).optional(),
  industry: filterValue.optional(),
  location: filterValue.optional(),
  size: z.enum(COMPANY_SIZES).optional(),
  status: z.enum(COMPANY_STATUSES).optional(),
  intentLevel: z.enum(INTENT_LEVELS).optional(),
  assignedTo: objectId.optional(),
  sort: z.enum(COMPANY_SORT_FIELDS).optional(),
  ...pageParams,
});

// size, domain and the intent fields are derived on the server, so they are rejected here.
export const createCompanySchema = z.strictObject({
  ...companyFields,
  status: companyFields.status.optional(),
  assignedTo: companyFields.assignedTo.optional(),
});

export const updateCompanySchema = z
  .strictObject(
    Object.fromEntries(
      Object.entries(companyFields).map(([key, schema]) => [key, schema.optional()]),
    ),
  )
  .refine(notEmpty, NOTHING_TO_UPDATE);
