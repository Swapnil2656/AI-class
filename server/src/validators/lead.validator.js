import { z } from 'zod';
import { LEAD_STATUSES } from '../utils/constants.js';
import { objectId, pageParams } from './common.validator.js';

const notEmpty = (body) => Object.keys(body).length > 0;
const NOTHING_TO_UPDATE = { message: 'provide at least one field to update' };

export const LEAD_SORT_FIELDS = [
  'createdAt',
  '-createdAt',
  'estimatedValue',
  '-estimatedValue',
  'nextFollowUpAt',
  '-nextFollowUpAt',
  'title',
  '-title',
];

// "unassigned" lists the leads waiting for an owner (Admin and Sales Manager).
export const UNASSIGNED = 'unassigned';

const title = z
  .string()
  .trim()
  .min(2, 'must be at least 2 characters')
  .max(150, 'must be at most 150 characters');
const followUp = z.coerce.date({ error: 'must be a valid date' }).nullable();

const editableFields = {
  title,
  contact: objectId.nullable(),
  assignedTo: objectId.nullable(),
  status: z.enum(LEAD_STATUSES),
  estimatedValue: z.number().min(0, 'must not be negative'),
  nextFollowUpAt: followUp,
};

export const listLeadsQuery = z.object({
  status: z.enum(LEAD_STATUSES).optional(),
  assignedTo: z.union([objectId, z.literal(UNASSIGNED)]).optional(),
  companyId: objectId.optional(),
  sort: z.enum(LEAD_SORT_FIELDS).optional(),
  ...pageParams,
});

// source, convertedAt and notes are set by the server, so they are rejected here.
export const createLeadSchema = z.strictObject({
  title,
  company: objectId,
  estimatedValue: editableFields.estimatedValue,
  contact: editableFields.contact.optional(),
  assignedTo: editableFields.assignedTo.optional(),
  status: editableFields.status.optional(),
  nextFollowUpAt: followUp.optional(),
});

export const updateLeadSchema = z
  .strictObject(
    Object.fromEntries(
      Object.entries(editableFields).map(([key, schema]) => [key, schema.optional()]),
    ),
  )
  .refine(notEmpty, NOTHING_TO_UPDATE);

export const addNoteSchema = z.strictObject({
  text: z.string().trim().min(1, 'is required').max(2000, 'must be at most 2000 characters'),
});
