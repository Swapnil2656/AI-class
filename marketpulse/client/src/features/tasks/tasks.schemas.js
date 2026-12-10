import { z } from 'zod';
import { EDITABLE_TASK_STATUSES } from '../../constants/tasks.js';

// Form inputs are strings; toTaskBody converts them. The server re-validates everything.
export const TASK_FORM_FIELDS = ['title', 'description', 'dueDate', 'status', 'assignedTo'];

export const taskSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, 'Title is required')
    .min(2, 'Title must be at least 2 characters')
    .max(150, 'Title must be at most 150 characters'),
  description: z.string().trim().max(2000, 'Description must be at most 2000 characters'),
  // <input type="datetime-local">: "YYYY-MM-DDTHH:mm" in the user's time zone.
  dueDate: z
    .string()
    .min(1, 'Due date is required')
    .refine((value) => !Number.isNaN(new Date(value).getTime()), 'Enter a valid date and time'),
  status: z.enum(EDITABLE_TASK_STATUSES, 'Choose a status'),
  assignedTo: z.string(),
  company: z.object({ _id: z.string() }).loose().nullable(),
});

const pad = (n) => String(n).padStart(2, '0');

/** A date as the value of a datetime-local input (local time). */
export function toDateTimeInput(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours(),
  )}:${pad(date.getMinutes())}`;
}

/** Tomorrow at 10:00 local time: the default due date of a new follow-up. */
export function defaultDueDate(now = new Date()) {
  const date = new Date(now);
  date.setDate(date.getDate() + 1);
  date.setHours(10, 0, 0, 0);
  return toDateTimeInput(date);
}

export const toTaskBody = (values, { includeAssignee = false } = {}) => ({
  title: values.title,
  description: values.description,
  dueDate: new Date(values.dueDate).toISOString(),
  status: values.status,
  ...(includeAssignee && values.assignedTo && { assignedTo: values.assignedTo }),
});
