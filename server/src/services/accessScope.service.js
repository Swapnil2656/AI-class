import mongoose from 'mongoose';
import { Company, User } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { ROLES } from '../utils/constants.js';

// Data scope: which records a user may see or change (architecture §1.7 layer 2, §3.6 matrix).
// Each function returns a Mongo filter that services merge into their queries, so a record
// outside the user's scope is simply "not found" (404), never revealed.
//
// Operators built here are wrapped in mongoose.trusted(), because sanitizeFilter (config/db.js)
// otherwise neutralises every $-operator in a filter.

const { trusted } = mongoose;

// Per-request caches: keyed by the user document that authenticate() loads for each request.
const teamCache = new WeakMap();
const companyIdCache = new WeakMap();

function cached(cache, user, load) {
  // Store the promise (not the query): a Mongoose query can only be executed once.
  if (!cache.has(user)) cache.set(user, load().exec());
  return cache.get(user);
}

/** Ids of the Sales Reps whose manager is this Sales Manager (decisions.md A-01). */
export function teamIds(manager) {
  return cached(teamCache, manager, () => User.distinct('_id', { manager: manager._id }));
}

/** Ids of the (non-archived) companies assigned to a Sales Rep. */
function assignedCompanyIds(rep) {
  return cached(companyIdCache, rep, () =>
    Company.distinct('_id', { assignedTo: rep._id, isArchived: false }),
  );
}

export async function companyScope(user) {
  if (user.role === ROLES.SALES_REP) return { assignedTo: user._id, isArchived: false };
  return { isArchived: false };
}

export async function contactScope(user) {
  if (user.role === ROLES.SALES_REP) {
    return { company: trusted({ $in: await assignedCompanyIds(user) }) };
  }
  return {};
}

export async function leadScope(user) {
  switch (user.role) {
    case ROLES.ADMIN:
      return {};
    case ROLES.SALES_MANAGER:
      // Own team's leads plus unassigned leads waiting to be assigned.
      return { assignedTo: trusted({ $in: [...(await teamIds(user)), null] }) };
    case ROLES.SALES_REP:
      return { assignedTo: user._id };
    default:
      throw ApiError.forbidden('Your role cannot access leads');
  }
}

export async function activityScope(user) {
  if (user.role === ROLES.SALES_REP) {
    return { company: trusted({ $in: await assignedCompanyIds(user) }) };
  }
  return {};
}

export async function taskScope(user) {
  switch (user.role) {
    case ROLES.ADMIN:
      return {};
    case ROLES.SALES_MANAGER:
      return { assignedTo: trusted({ $in: [user._id, ...(await teamIds(user))] }) };
    default:
      return { assignedTo: user._id };
  }
}
