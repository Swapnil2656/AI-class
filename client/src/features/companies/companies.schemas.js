import { z } from 'zod';
import { COMPANY_STATUSES } from '../../constants/companies.js';

// Form inputs are strings; onSubmit converts the numbers. The server re-validates everything.
const text = (label, max) =>
  z
    .string()
    .trim()
    .min(1, `${label} is required`)
    .min(2, `${label} must be at least 2 characters`)
    .max(max, `${label} must be at most ${max} characters`);

export const companySchema = z.object({
  name: text('Name', 150),
  website: z
    .string()
    .trim()
    .min(1, 'Website is required')
    .max(300, 'Website must be at most 300 characters')
    .regex(/^(https?:\/\/)?([a-z0-9-]+\.)+[a-z]{2,}(\/.*)?$/i, 'Enter a website like acme.com'),
  industry: text('Industry', 100),
  location: text('Location', 100),
  employeeCount: z.string().trim().regex(/^\d+$/, 'Enter a whole number of employees'),
  annualRevenue: z
    .string()
    .trim()
    .regex(/^\d+(\.\d+)?$/, 'Enter the annual revenue as a number'),
  status: z.enum(COMPANY_STATUSES, 'Choose a status'),
  assignedTo: z.string(),
});

export const toCompanyBody = ({ employeeCount, annualRevenue, assignedTo, ...values }) => ({
  ...values,
  employeeCount: Number(employeeCount),
  annualRevenue: Number(annualRevenue),
  assignedTo: assignedTo || null,
});
