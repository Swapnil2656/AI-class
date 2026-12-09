import { Company, Contact, Lead, User } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { ROLES } from '../utils/constants.js';
import { buildMeta, parsePagination } from '../utils/pagination.js';
import { LEAD_SORT_FIELDS, UNASSIGNED } from '../validators/lead.validator.js';
import { companyScope, leadScope } from './accessScope.service.js';

const LIST_POPULATE = [
  { path: 'company', select: 'name domain' },
  { path: 'contact', select: 'firstName lastName email' },
  { path: 'assignedTo', select: 'name email' },
];
const DETAIL_POPULATE = [
  { path: 'company', select: 'name domain' },
  { path: 'contact', select: 'firstName lastName email phone designation' },
  { path: 'assignedTo', select: 'name email' },
  { path: 'notes.author', select: 'name' },
];

const sameId = (a, b) => String(a ?? '') === String(b ?? '');
const invalid = (field, message) => ApiError.validation([{ field, message }]);

/**
 * Notification call site (Task 06 rule 6). Task 10 wires notification.service here:
 * `lead_assigned` when the assignee changes, `lead_status_changed` when the status changes.
 */
function notifyLeadChanges(_change) {
  // Intentionally empty until Task 10. _change = { actor, lead, previous: { status, assignedTo } }.
}

async function findScopedOr404(actor, id) {
  const lead = await Lead.findOne({ $and: [{ _id: id }, await leadScope(actor)] });
  if (!lead) throw ApiError.notFound('Lead not found');
  return lead;
}

/**
 * Who may own a lead (architecture §3.6): a Sales Rep only themselves; a Sales Manager an
 * active rep in their own team; an Admin any active rep. Admins and managers may also unassign.
 */
async function assertAssignable(actor, assigneeId) {
  if (actor.role === ROLES.SALES_REP) {
    if (!sameId(assigneeId, actor._id)) {
      throw invalid('assignedTo', 'sales reps can only assign leads to themselves');
    }
    return;
  }
  if (assigneeId === null) return;

  const filter = { _id: assigneeId, role: ROLES.SALES_REP, isActive: true };
  if (actor.role === ROLES.SALES_MANAGER) filter.manager = actor._id;
  if (!(await User.exists(filter))) {
    throw invalid(
      'assignedTo',
      actor.role === ROLES.SALES_MANAGER
        ? 'must be an active sales rep in your team'
        : 'must be an active sales rep',
    );
  }
}

/** Rule 3: a lead's contact must work at the lead's company. */
async function assertContactAtCompany(contactId, companyId) {
  if (contactId === null || contactId === undefined) return;
  if (!(await Contact.exists({ _id: contactId, company: companyId }))) {
    throw invalid('contact', "must be a contact at the lead's company");
  }
}

function buildListFilter(query) {
  const filter = {};
  if (query.status) filter.status = query.status;
  if (query.companyId) filter.company = query.companyId;
  if (query.assignedTo)
    filter.assignedTo = query.assignedTo === UNASSIGNED ? null : query.assignedTo;
  return filter;
}

export async function listLeads(actor, query) {
  // $and keeps both conditions on `assignedTo` (the filter's and the scope's).
  const filter = { $and: [buildListFilter(query), await leadScope(actor)] };
  const { page, limit, skip, sort } = parsePagination(query, {
    allowedSort: LEAD_SORT_FIELDS,
    defaultSort: '-createdAt',
  });
  const [leads, total] = await Promise.all([
    Lead.find(filter)
      .select('-notes')
      .populate(LIST_POPULATE)
      .sort(sort)
      .skip(skip)
      .limit(limit)
      .lean(),
    Lead.countDocuments(filter),
  ]);
  return { leads, meta: buildMeta(total, page, limit) };
}

export async function getLead(actor, id) {
  const lead = await findScopedOr404(actor, id);
  return lead.populate(DETAIL_POPULATE);
}

export async function createLead(actor, data) {
  const company = await Company.exists({ ...(await companyScope(actor)), _id: data.company });
  if (!company) throw invalid('company', 'must be an active company you can access');
  await assertContactAtCompany(data.contact, data.company);

  // A rep's new lead is theirs unless they say otherwise (and they may only say themselves).
  const assignedTo =
    data.assignedTo !== undefined
      ? data.assignedTo
      : actor.role === ROLES.SALES_REP
        ? actor._id
        : null;
  await assertAssignable(actor, assignedTo);

  const lead = await Lead.create({ ...data, assignedTo, source: 'manual' });
  notifyLeadChanges({ actor, lead, previous: { status: null, assignedTo: null } });
  return lead.populate(DETAIL_POPULATE);
}

export async function updateLead(actor, id, changes) {
  const lead = await findScopedOr404(actor, id);
  if (changes.contact !== undefined) await assertContactAtCompany(changes.contact, lead.company);
  if (changes.assignedTo !== undefined && !sameId(changes.assignedTo, lead.assignedTo)) {
    await assertAssignable(actor, changes.assignedTo);
  }

  const previous = { status: lead.status, assignedTo: lead.assignedTo };
  // Lead.pre('validate') sets convertedAt on Converted and clears it when leaving Converted.
  lead.set(changes);
  await lead.save();
  notifyLeadChanges({ actor, lead, previous });
  return lead.populate(DETAIL_POPULATE);
}

export async function addNote(actor, id, text) {
  const lead = await findScopedOr404(actor, id);
  lead.notes.push({ text, author: actor._id });
  await lead.save();
  return lead.populate(DETAIL_POPULATE);
}

export async function deleteLead(actor, id) {
  const lead = await findScopedOr404(actor, id);
  await lead.deleteOne();
  return { _id: lead._id };
}
