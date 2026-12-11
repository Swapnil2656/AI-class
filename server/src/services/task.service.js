import mongoose from 'mongoose';
import { Company, Lead, Task, User } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { ROLES } from '../utils/constants.js';
import { buildMeta, parsePagination } from '../utils/pagination.js';
import { TASK_SORT_FIELDS } from '../validators/task.validator.js';
import { companyScope, leadScope, taskScope } from './accessScope.service.js';

// Follow-up tasks (Spec Module 8, architecture §5.4). A task outside the user's task scope is
// "not found" (404); assignment and links follow the permission matrix in architecture §3.6.

const { trusted } = mongoose;

export const OPEN_TASK_STATUSES = Object.freeze(['Pending', 'In Progress']);
export const DUE_SOON_MS = 24 * 60 * 60 * 1000; // decisions.md A-07

const POPULATE = [
  { path: 'assignedTo', select: 'name email role' },
  { path: 'createdBy', select: 'name' },
  { path: 'company', select: 'name domain' },
  { path: 'lead', select: 'title status' },
];

const sameId = (a, b) => String(a ?? '') === String(b ?? '');
const invalid = (field, message) => ApiError.validation([{ field, message }]);

/**
 * Tabs on the Tasks page. They use the due date as well as the status, so a task that is past
 * due shows as overdue even before the reminder job has marked it.
 */
function viewFilter(view, now) {
  switch (view) {
    case 'pending':
      return { status: trusted({ $in: OPEN_TASK_STATUSES }), dueDate: trusted({ $gte: now }) };
    case 'overdue':
      return {
        $or: [
          { status: 'Overdue' },
          { status: trusted({ $in: OPEN_TASK_STATUSES }), dueDate: trusted({ $lt: now }) },
        ],
      };
    case 'completed':
      return { status: 'Completed' };
    default:
      return {};
  }
}

const DEFAULT_SORT = { completed: '-completedAt' };

async function findScopedOr404(actor, id) {
  const task = await Task.findOne({ $and: [{ _id: id }, await taskScope(actor)] });
  if (!task) throw ApiError.notFound('Task not found');
  return task;
}

/**
 * Who a task may be assigned to: Sales Reps and Marketing Managers only themselves; a Sales
 * Manager themselves or an active rep in their team; an Admin any active user.
 */
async function assertAssignable(actor, assigneeId) {
  if (sameId(assigneeId, actor._id)) return;
  switch (actor.role) {
    case ROLES.ADMIN:
      if (await User.exists({ _id: assigneeId, isActive: true })) return;
      throw invalid('assignedTo', 'must be an active user');
    case ROLES.SALES_MANAGER:
      if (
        await User.exists({
          _id: assigneeId,
          role: ROLES.SALES_REP,
          manager: actor._id,
          isActive: true,
        })
      ) {
        return;
      }
      throw invalid('assignedTo', 'must be you or an active sales rep in your team');
    default:
      throw invalid('assignedTo', 'you can only assign tasks to yourself');
  }
}

async function findLeadInScope(actor, leadId) {
  let scope;
  try {
    scope = await leadScope(actor);
  } catch {
    throw invalid('lead', 'your role cannot link tasks to leads');
  }
  const lead = await Lead.findOne({ $and: [{ _id: leadId }, scope] }).select('company');
  if (!lead) throw invalid('lead', 'must be a lead you can access');
  return lead;
}

/**
 * Resolves the task's company and lead after a change. Both must be inside the actor's scope,
 * and a linked lead fixes the company: linking only a lead links its company too.
 */
async function resolveLinks(actor, changes, current = { company: null, lead: null }) {
  const leadChanged = changes.lead !== undefined && !sameId(changes.lead, current.lead);
  const companyChanged = changes.company !== undefined && !sameId(changes.company, current.company);
  if (!leadChanged && !companyChanged) return {};

  const leadId = changes.lead !== undefined ? changes.lead : current.lead;
  let companyId = changes.company !== undefined ? changes.company : current.company;

  let lead = null;
  if (leadId) {
    lead = leadChanged ? await findLeadInScope(actor, leadId) : await Lead.findById(leadId);
    if (changes.company === undefined || changes.company === null) companyId = lead?.company;
    else if (lead && !sameId(lead.company, companyId)) {
      throw invalid('lead', 'must belong to the linked company');
    }
  }

  // A lead the user can work on brings its company along, even when the company itself is
  // assigned to another rep (a manager may give a rep a lead at someone else's account).
  const companyComesWithLead = lead && sameId(lead.company, companyId);
  if (companyId && !companyComesWithLead && !sameId(companyId, current.company)) {
    const inScope = await Company.exists({ ...(await companyScope(actor)), _id: companyId });
    if (!inScope) throw invalid('company', 'must be an active company you can access');
  }
  return { company: companyId ?? null, lead: leadId ?? null };
}

export async function listTasks(actor, query, now = new Date()) {
  const conditions = [viewFilter(query.view, now), await taskScope(actor)];
  if (query.status) conditions.push({ status: query.status });
  if (query.assignedTo) conditions.push({ assignedTo: query.assignedTo });
  const filter = { $and: conditions };

  const { page, limit, skip, sort } = parsePagination(query, {
    allowedSort: TASK_SORT_FIELDS,
    defaultSort: DEFAULT_SORT[query.view] ?? 'dueDate',
  });
  const [tasks, total] = await Promise.all([
    Task.find(filter).populate(POPULATE).sort(sort).skip(skip).limit(limit).lean(),
    Task.countDocuments(filter),
  ]);
  return { tasks, meta: buildMeta(total, page, limit) };
}

export async function getTask(actor, id) {
  const task = await findScopedOr404(actor, id);
  return task.populate(POPULATE);
}

export async function createTask(actor, data) {
  const assignedTo = data.assignedTo ?? actor._id;
  await assertAssignable(actor, assignedTo);
  const links = await resolveLinks(actor, data);

  const task = await Task.create({ ...data, ...links, assignedTo, createdBy: actor._id });
  return task.populate(POPULATE);
}

export async function updateTask(actor, id, changes, now = new Date()) {
  const task = await findScopedOr404(actor, id);
  if (changes.assignedTo !== undefined && !sameId(changes.assignedTo, task.assignedTo)) {
    await assertAssignable(actor, changes.assignedTo);
  }
  const links = await resolveLinks(actor, changes, { company: task.company, lead: task.lead });

  task.set({ ...changes, ...links });
  // Moving an overdue task's due date into the future makes it pending again.
  if (task.status === 'Overdue' && changes.status === undefined && task.dueDate >= now) {
    task.status = 'Pending';
  }
  // Task.pre('validate') sets completedAt on Completed and clears it otherwise.
  await task.save();
  return task.populate(POPULATE);
}

/** Admins, Sales Managers (within their scope) and the task's creator may delete it. */
export async function deleteTask(actor, id) {
  const task = await findScopedOr404(actor, id);
  const mayDelete =
    actor.role === ROLES.ADMIN ||
    actor.role === ROLES.SALES_MANAGER ||
    sameId(task.createdBy, actor._id);
  if (!mayDelete) throw ApiError.forbidden('Only the task creator or a manager can delete it');
  await task.deleteOne();
  return { _id: task._id };
}

/** Open tasks whose due date has passed become Overdue (reminder job). */
export async function markOverdueTasks(now = new Date()) {
  const { modifiedCount } = await Task.updateMany(
    { status: trusted({ $in: OPEN_TASK_STATUSES }), dueDate: trusted({ $lt: now }) },
    { status: 'Overdue' },
  );
  return modifiedCount;
}

/** Open tasks due within the next 24 hours (reminder job). */
export function findTasksDueSoon(now = new Date()) {
  return Task.find({
    status: trusted({ $in: OPEN_TASK_STATUSES }),
    dueDate: trusted({ $gte: now, $lte: new Date(now.getTime() + DUE_SOON_MS) }),
  })
    .select('title assignedTo dueDate')
    .lean();
}
