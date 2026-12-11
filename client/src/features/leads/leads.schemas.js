import { z } from 'zod';
import { LEAD_STATUSES } from '../../constants/leads.js';

// Form inputs are strings; toLeadBody converts them. The server re-validates everything.
const leadFields = {
  title: z
    .string()
    .trim()
    .min(1, 'Title is required')
    .min(2, 'Title must be at least 2 characters')
    .max(150, 'Title must be at most 150 characters'),
  estimatedValue: z
    .string()
    .trim()
    .regex(/^\d+(\.\d+)?$/, 'Enter the estimated value as a number'),
  status: z.enum(LEAD_STATUSES, 'Choose a status'),
  nextFollowUpAt: z.string(), // '' or YYYY-MM-DD from <input type="date">
  contact: z.string(),
  assignedTo: z.string(),
};

export const editLeadSchema = z.object(leadFields);

export const createLeadSchema = z.object({
  ...leadFields,
  company: z
    .object({ _id: z.string(), name: z.string() }, 'Choose a company')
    .nullable()
    .refine(Boolean, 'Choose a company'),
});

/** `includeAssignee`: only Admins and Sales Managers choose an owner (reps own their leads). */
export function toLeadBody(
  { company, estimatedValue, nextFollowUpAt, contact, assignedTo, ...values },
  { includeAssignee },
) {
  return {
    ...values,
    ...(company ? { company: company._id } : {}),
    estimatedValue: Number(estimatedValue),
    nextFollowUpAt: nextFollowUpAt || null,
    contact: contact || null,
    ...(includeAssignee ? { assignedTo: assignedTo || null } : {}),
  };
}

/** '2026-12-20T00:00:00.000Z' → '2026-12-20' for a date input. */
export const toDateInput = (value) => (value ? String(value).slice(0, 10) : '');
