import { User } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { ROLES } from '../utils/constants.js';
import { buildMeta, parsePagination } from '../utils/pagination.js';
import { USER_SORT_FIELDS } from '../validators/user.validator.js';

async function findUserOr404(id) {
  const user = await User.findById(id);
  if (!user) throw ApiError.notFound('User not found');
  return user;
}

/** A Sales Rep's manager must be an active Sales Manager. */
async function assertValidManager(managerId) {
  const manager = await User.findOne({ _id: managerId, role: ROLES.SALES_MANAGER, isActive: true });
  if (!manager) {
    throw ApiError.validation([{ field: 'manager', message: 'must be an active sales manager' }]);
  }
}

/** Admin: every user. Sales Manager: only their own team (for assigning leads and tasks). */
export async function listUsers(actor, query) {
  const filter = {};
  if (actor.role === ROLES.SALES_MANAGER) filter.manager = actor._id;
  if (query.role) filter.role = query.role;
  if (query.isActive !== undefined) filter.isActive = query.isActive;

  const { page, limit, skip, sort } = parsePagination(query, {
    allowedSort: USER_SORT_FIELDS,
    defaultSort: 'name',
  });
  const [users, total] = await Promise.all([
    User.find(filter).sort(sort).skip(skip).limit(limit),
    User.countDocuments(filter),
  ]);
  return { users, meta: buildMeta(total, page, limit) };
}

export async function createUser(data) {
  if (await User.exists({ email: data.email })) {
    throw ApiError.conflict('A user with this email already exists', [
      { field: 'email', message: 'is already registered' },
    ]);
  }
  if (data.manager) {
    if (data.role !== ROLES.SALES_REP) {
      throw ApiError.validation([
        { field: 'manager', message: 'only a sales rep can have a manager' },
      ]);
    }
    await assertValidManager(data.manager);
  }
  return User.create(data);
}

export function getUser(id) {
  return findUserOr404(id);
}

export async function updateUser(actor, id, changes) {
  const user = await findUserOr404(id);
  const isSelf = user._id.equals(actor._id);

  // Stop the only way an Admin could lock everyone (including themselves) out.
  if (isSelf && (changes.isActive === false || (changes.role && changes.role !== ROLES.ADMIN))) {
    throw ApiError.badRequest('You cannot deactivate yourself or remove your own admin role');
  }

  const newRole = changes.role ?? user.role;
  if (user.role === ROLES.SALES_MANAGER && newRole !== ROLES.SALES_MANAGER) {
    if (await User.exists({ manager: user._id })) {
      throw ApiError.conflict('Reassign this manager’s team before changing their role');
    }
  }

  if (newRole !== ROLES.SALES_REP) {
    if (changes.manager) {
      throw ApiError.validation([
        { field: 'manager', message: 'only a sales rep can have a manager' },
      ]);
    }
    user.manager = null;
  } else if (changes.manager !== undefined) {
    if (changes.manager) await assertValidManager(changes.manager);
    user.manager = changes.manager;
  }

  for (const field of ['name', 'phone', 'role']) {
    if (changes[field] !== undefined) user[field] = changes[field];
  }
  if (changes.isActive !== undefined && changes.isActive !== user.isActive) {
    user.isActive = changes.isActive;
    // Deactivation also invalidates existing tokens, so reactivating cannot revive them.
    if (!changes.isActive) user.tokenVersion += 1;
  }

  await user.save();
  return user;
}

/** "Delete" deactivates: users own records that must keep their history. */
export function deactivateUser(actor, id) {
  return updateUser(actor, id, { isActive: false });
}

/** Any user may change their own name and phone; nothing else. */
export async function updateProfile(user, { name, phone }) {
  if (name !== undefined) user.name = name;
  if (phone !== undefined) user.phone = phone;
  await user.save();
  return user;
}
