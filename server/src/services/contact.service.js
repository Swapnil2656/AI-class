import { Company, Contact, Lead } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { buildMeta, parsePagination } from '../utils/pagination.js';
import { escapeRegex } from '../utils/regex.js';
import { CONTACT_SORT_FIELDS } from '../validators/contact.validator.js';
import { companyScope, contactScope } from './accessScope.service.js';

const COMPANY_FIELDS = 'name domain';

const duplicateEmail = () =>
  ApiError.conflict('This company already has a contact with this email', [
    { field: 'email', message: 'is already a contact at this company' },
  ]);

/** Saves, turning the (company, email) unique index into a field-level 409. */
async function saveContact(contact) {
  try {
    await contact.save();
  } catch (error) {
    if (error?.code === 11000) throw duplicateEmail();
    throw error;
  }
  return contact.populate('company', COMPANY_FIELDS);
}

async function findScopedOr404(actor, id) {
  const contact = await Contact.findOne({ $and: [{ _id: id }, await contactScope(actor)] });
  if (!contact) throw ApiError.notFound('Contact not found');
  return contact;
}

/** New contacts go on a company the user can see (a Sales Rep: one assigned to them). */
async function assertCompanyAccessible(actor, companyId) {
  const company = await Company.exists({ ...(await companyScope(actor)), _id: companyId });
  if (!company) {
    throw ApiError.validation([
      { field: 'company', message: 'must be an active company you can access' },
    ]);
  }
}

function buildListFilter(query) {
  const filter = {};
  if (query.companyId) filter.company = query.companyId;
  // Same rule as company search (decisions.md Q-07): case-insensitive prefix.
  if (query.search) {
    const prefix = new RegExp(`^${escapeRegex(query.search)}`, 'i');
    filter.$or = [{ firstName: prefix }, { lastName: prefix }, { email: prefix }];
  }
  return filter;
}

export async function listContacts(actor, query) {
  // $and keeps both conditions on `company` (the filter's and the scope's).
  const filter = { $and: [buildListFilter(query), await contactScope(actor)] };
  const { page, limit, skip, sort } = parsePagination(query, {
    allowedSort: CONTACT_SORT_FIELDS,
    defaultSort: 'lastName',
  });
  const [contacts, total] = await Promise.all([
    Contact.find(filter)
      .populate('company', COMPANY_FIELDS)
      .sort(sort)
      .skip(skip)
      .limit(limit)
      .lean(),
    Contact.countDocuments(filter),
  ]);
  return { contacts, meta: buildMeta(total, page, limit) };
}

export async function getContact(actor, id) {
  const contact = await findScopedOr404(actor, id);
  return contact.populate('company', COMPANY_FIELDS);
}

export async function createContact(actor, data) {
  await assertCompanyAccessible(actor, data.company);
  return saveContact(new Contact(data));
}

export async function updateContact(actor, id, changes) {
  const contact = await findScopedOr404(actor, id);
  contact.set(changes);
  return saveContact(contact);
}

/** Leads that named this contact keep their company and history; only the link is cleared. */
export async function deleteContact(actor, id) {
  const contact = await findScopedOr404(actor, id);
  await Lead.updateMany({ contact: contact._id }, { contact: null });
  await contact.deleteOne();
  return { _id: contact._id };
}
