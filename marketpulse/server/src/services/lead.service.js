import mongoose from 'mongoose';
import { Company, Contact, Lead, User } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { CLOSED_LEAD_STATUSES, ROLES } from '../utils/constants.js';
import { buildMeta, parsePagination } from '../utils/pagination.js';
import { LEAD_SORT_FIELDS, UNASSIGNED } from '../validators/lead.validator.js';
import { companyScope, leadScope } from './accessScope.service.js';
import { notifyTargetsForCompany } from './campaignAnalytics.service.js';
import { notify, salesManagerIds } from './notification.service.js';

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

const withoutActor = (ids, actor) => ids.filter((id) => !sameId(id, actor?._id));

/** The rep on the lead and their manager; Sales Managers when the lead has no rep yet. */
async function leadWatchers(lead) {
  if (!lead.assignedTo) return salesManagerIds();
  const rep = await User.findById(lead.assignedTo).select('manager');
  return [lead.assignedTo, rep?.manager].filter(Boolean);
}

/**
 * Lead notifications (architecture §3.5, §5.6). `previous` is the lead before the change
 * (`{ status: null, assignedTo: null }` for a new lead); `actor` is null for website enquiries.
 * Nobody is notified about their own change.
 * - lead_assigned: the new assignee; a new lead without one goes to every Sales Manager.
 * - lead_status_changed: the rep and their manager, minus anyone already told it was assigned.
 * - A conversion may complete a campaign's target (campaign_target_reached).
 */
async function notifyLeadChanges({ actor, lead, previous }) {
  const isNew = previous.status === null;
  const assigned = [];

  if (lead.assignedTo && !sameId(lead.assignedTo, previous.assignedTo)) {
    assigned.push(...withoutActor([lead.assignedTo], actor));
    await notify({
      recipients: assigned,
      type: 'lead_assigned',
      title: 'Lead assigned to you',
      message: `${lead.title} is now yours.`,
      entityType: 'lead',
      entityId: lead._id,
    });
  } else if (isNew && !lead.assignedTo) {
    await notify({
      recipients: withoutActor(await salesManagerIds(), actor),
      type: 'lead_assigned',
      title: 'New lead to assign',
      message: `${lead.title} has no owner yet.`,
      entityType: 'lead',
      entityId: lead._id,
    });
  }

  if (!isNew && lead.status !== previous.status) {
    const recipients = withoutActor(await leadWatchers(lead), actor).filter(
      (id) => !assigned.some((other) => sameId(other, id)),
    );
    await notify({
      recipients,
      type: 'lead_status_changed',
      title: 'Lead status changed',
      message: `${lead.title} moved from ${previous.status} to ${lead.status}${actor ? ` by ${actor.name}` : ''}.`,
      entityType: 'lead',
      entityId: lead._id,
    });
  }

  if (lead.status === 'Converted' && previous.status !== 'Converted') {
    await notifyTargetsForCompany(lead.company);
  }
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
  await notifyLeadChanges({ actor, lead, previous: { status: null, assignedTo: null } });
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
  await notifyLeadChanges({ actor, lead, previous });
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

const splitName = (name) => {
  const [firstName, ...rest] = name.trim().split(/\s+/);
  // Contact.lastName is required; a one-word name keeps a dash until a rep edits it.
  return { firstName, lastName: rest.join(' ') || '-' };
};

/** Finds the enquirer's contact at the company (by email) or creates it. */
async function findOrCreateEnquiryContact(company, form) {
  const existing = await Contact.findOne({ company: company._id, email: form.email });
  if (existing) return existing;
  try {
    return await Contact.create({
      ...splitName(form.name),
      email: form.email,
      phone: form.phone || undefined,
      company: company._id,
    });
  } catch (error) {
    // Two submissions at once: the other one created it.
    if (error?.code === 11000) return Contact.findOne({ company: company._id, email: form.email });
    throw error;
  }
}

/**
 * A contact-form submission from the demo site (architecture §3.5): find or create the contact,
 * then create a New `website_enquiry` lead assigned to the company's rep (or unassigned) with the
 * message as its first note. A second enquiry from the same contact while their earlier website
 * lead is still open adds a note to that lead instead of opening another one.
 * @returns {{ lead, created: boolean }}
 */
export async function createFromEnquiry(company, form) {
  const contact = await findOrCreateEnquiryContact(company, form);
  const note = form.message ? [{ text: form.message, author: null }] : [];

  const open = await Lead.findOne({
    contact: contact._id,
    source: 'website_enquiry',
    status: mongoose.trusted({ $nin: CLOSED_LEAD_STATUSES }),
  });
  if (open) {
    open.notes.push(
      ...(note.length ? note : [{ text: 'Sent another website enquiry', author: null }]),
    );
    await open.save();
    return { lead: open, created: false };
  }

  const lead = await Lead.create({
    title: `Website enquiry — ${company.name}`,
    company: company._id,
    contact: contact._id,
    assignedTo: company.assignedTo ?? null,
    estimatedValue: 0,
    source: 'website_enquiry',
    notes: note,
  });
  await notifyLeadChanges({ actor: null, lead, previous: { status: null, assignedTo: null } });
  return { lead, created: true };
}
