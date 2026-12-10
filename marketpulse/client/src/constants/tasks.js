import { ROLES } from './roles.js';

// Mirrors server/src/utils/constants.js TASK_STATUSES (architecture rule R9). Change both together.
export const TASK_STATUSES = Object.freeze(['Pending', 'In Progress', 'Completed', 'Overdue']);
// Overdue is set by the server's reminder job, never chosen in a form.
export const EDITABLE_TASK_STATUSES = Object.freeze(['Pending', 'In Progress', 'Completed']);
export const OPEN_TASK_STATUSES = Object.freeze(['Pending', 'In Progress']);

export const TASK_STATUS_TONES = Object.freeze({
  Pending: 'gray',
  'In Progress': 'blue',
  Completed: 'green',
  Overdue: 'red',
});

export const TASK_VIEWS = Object.freeze([
  { id: 'pending', label: 'Pending' },
  { id: 'overdue', label: 'Overdue' },
  { id: 'completed', label: 'Completed' },
]);

// Same rules as server/src/services/task.service.js (architecture §3.6).
const { ADMIN, SALES_MANAGER } = ROLES;
/** Admins assign to anyone, Sales Managers to their team; everyone else only to themselves. */
export const canAssignTasks = (role) => [ADMIN, SALES_MANAGER].includes(role);
export const canDeleteTask = (user, task) =>
  [ADMIN, SALES_MANAGER].includes(user.role) || task.createdBy?._id === user._id;

/** An open task whose due date has passed counts as overdue, even before the job marks it. */
export const isOverdue = (task, now = Date.now()) =>
  task.status === 'Overdue' ||
  (OPEN_TASK_STATUSES.includes(task.status) && new Date(task.dueDate).getTime() < now);
