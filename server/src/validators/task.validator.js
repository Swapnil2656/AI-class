import { z } from 'zod';
import { TASK_STATUSES } from '../utils/constants.js';
import { objectId, pageParams } from './common.validator.js';

// Overdue is set only by the reminder job, never by a user.
export const EDITABLE_TASK_STATUSES = TASK_STATUSES.filter((status) => status !== 'Overdue');
export const TASK_VIEWS = ['pending', 'overdue', 'completed'];
export const TASK_SORT_FIELDS = [
  'dueDate',
  '-dueDate',
  'createdAt',
  '-createdAt',
  'completedAt',
  '-completedAt',
];

const title = z
  .string()
  .trim()
  .min(2, 'must be at least 2 characters')
  .max(150, 'must be at most 150 characters');
const description = z.string().trim().max(2000, 'must be at most 2000 characters');
// A full date-time with a time zone (the client sends toISOString()).
const dueDate = z.iso
  .datetime({ offset: true, error: 'must be a valid date and time' })
  .transform((value) => new Date(value));

const editableFields = {
  title,
  description,
  dueDate,
  status: z.enum(EDITABLE_TASK_STATUSES, {
    error: `must be one of ${EDITABLE_TASK_STATUSES.join(', ')}`,
  }),
  assignedTo: objectId,
  company: objectId.nullable(),
  lead: objectId.nullable(),
};

export const listTasksQuery = z.object({
  view: z.enum(TASK_VIEWS).optional(),
  status: z.enum(TASK_STATUSES).optional(),
  assignedTo: objectId.optional(),
  sort: z.enum(TASK_SORT_FIELDS).optional(),
  ...pageParams,
});

// createdBy and completedAt are set by the server, so they are rejected here.
export const createTaskSchema = z.strictObject({
  title,
  dueDate,
  description: description.optional(),
  status: editableFields.status.optional(),
  assignedTo: editableFields.assignedTo.optional(),
  company: editableFields.company.optional(),
  lead: editableFields.lead.optional(),
});

export const updateTaskSchema = z
  .strictObject(
    Object.fromEntries(
      Object.entries(editableFields).map(([key, schema]) => [key, schema.optional()]),
    ),
  )
  .refine((body) => Object.keys(body).length > 0, {
    message: 'provide at least one field to update',
  });
