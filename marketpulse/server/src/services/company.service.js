import mongoose from 'mongoose';
import { Company, User } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { ROLES } from '../utils/constants.js';
import { normalizeDomain } from '../utils/domain.js';
import { buildMeta, parsePagination } from '../utils/pagination.js';
import { COMPANY_SORT_FIELDS } from '../validators/company.validator.js';
import { companyScope } from './accessScope.service.js';

// Only the columns the Companies table shows (architecture §4.5).
const LIST_FIELDS =
  'name website domain industry location employeeCount annualRevenue size status intentScore intentLevel assignedTo lastActivityAt createdAt';
const ASSIGNEE_FIELDS = 'name email';

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const duplicateDomain = () =>
  ApiError.conflict('A company with this website domain already exists', [
    { field: 'website', message: 'another company already uses this domain' },
  ]);

/** Companies can only be assigned to active Sales Reps. */
async function assertValidAssignee(userId) {
  const rep = await User.exists({ _id: userId, role: ROLES.SALES_REP, isActive: true });
  if (!rep) {
    throw ApiError.validation([{ field: 'assignedTo', message: 'must be an active sales rep' }]);
  }
}

/** The domain index is unique across archived companies too, so an archived one also blocks it. */
async function assertDomainFree(website, exceptId) {
  const domain = normalizeDomain(website);
  const filter = { domain };
  // trusted(): sanitizeFilter (config/db.js) would otherwise strip the $ne operator.
  if (exceptId) filter._id = mongoose.trusted({ $ne: exceptId });
  if (await Company.exists(filter)) throw duplicateDomain();
}

/** Saves, turning a unique-index race on domain into the same 409 as the pre-check. */
async function saveCompany(company) {
  try {
    await company.save();
  } catch (error) {
    if (error?.code === 11000) throw duplicateDomain();
    throw error;
  }
  return company.populate('assignedTo', ASSIGNEE_FIELDS);
}

async function findScopedOr404(actor, id) {
  const company = await Company.findOne({ ...(await companyScope(actor)), _id: id });
  if (!company) throw ApiError.notFound('Company not found');
  return company;
}

function buildListFilter(query) {
  const filter = {};
  for (const field of ['industry', 'location', 'size', 'status', 'intentLevel', 'assignedTo']) {
    if (query[field] !== undefined) filter[field] = query[field];
  }
  // Q-07: case-insensitive prefix match, so "acm" finds "Acme Corp" while typing.
  if (query.search) filter.name = new RegExp(`^${escapeRegex(query.search)}`, 'i');
  return filter;
}

export async function listCompanies(actor, query) {
  // Scope is applied last so a Sales Rep cannot widen it with ?assignedTo=<someone else>.
  const filter = { ...buildListFilter(query), ...(await companyScope(actor)) };
  const { page, limit, skip, sort } = parsePagination(query, {
    allowedSort: COMPANY_SORT_FIELDS,
    defaultSort: '-intentScore',
  });
  const [companies, total] = await Promise.all([
    Company.find(filter)
      .select(LIST_FIELDS)
      .populate('assignedTo', ASSIGNEE_FIELDS)
      .sort(sort)
      .skip(skip)
      .limit(limit)
      .lean(),
    Company.countDocuments(filter),
  ]);
  return { companies, meta: buildMeta(total, page, limit) };
}

/** Q-09: dropdown values that exist in the companies the user can see. */
export async function listFilterOptions(actor) {
  const scope = await companyScope(actor);
  const [industries, locations] = await Promise.all([
    Company.distinct('industry', scope),
    Company.distinct('location', scope),
  ]);
  const sorted = (values) => values.sort((a, b) => a.localeCompare(b));
  return { industries: sorted(industries), locations: sorted(locations) };
}

export async function getCompany(actor, id) {
  const company = await findScopedOr404(actor, id);
  return company.populate('assignedTo', ASSIGNEE_FIELDS);
}

export async function createCompany(data) {
  await assertDomainFree(data.website);
  if (data.assignedTo) await assertValidAssignee(data.assignedTo);
  return saveCompany(new Company(data));
}

export async function updateCompany(actor, id, changes) {
  const company = await findScopedOr404(actor, id);
  if (changes.website !== undefined) await assertDomainFree(changes.website, company._id);
  if (changes.assignedTo) await assertValidAssignee(changes.assignedTo);
  company.set(changes);
  return saveCompany(company);
}

/** "Delete" archives, so the company's contacts, leads and activity history stay intact. */
export async function archiveCompany(actor, id) {
  const company = await findScopedOr404(actor, id);
  company.isArchived = true;
  await company.save();
  return company;
}
