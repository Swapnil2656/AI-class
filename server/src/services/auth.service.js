import { randomBytes } from 'node:crypto';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { passwordHashRounds, User } from '../models/index.js';
import { ApiError } from '../utils/ApiError.js';
import { ROLES } from '../utils/constants.js';

const JWT_ALGORITHM = 'HS256';
const INVALID_CREDENTIALS = 'Invalid email or password';

const invalidSession = () =>
  new ApiError(401, 'SESSION_INVALID', 'Your session is no longer valid. Please log in again.');

// Compared against when the email is unknown, so both login failures take the same time
// and response timing does not reveal which emails have accounts.
let dummyHash;
const getDummyHash = () =>
  (dummyHash ??= bcrypt.hash(randomBytes(16).toString('hex'), passwordHashRounds()));

/** Payload { sub, role, tv } (ADR-07). `tv` lets a password change invalidate older tokens. */
export function signToken(user) {
  return jwt.sign({ role: user.role, tv: user.tokenVersion }, env.JWT_SECRET, {
    algorithm: JWT_ALGORITHM,
    expiresIn: env.JWT_EXPIRES_IN,
    subject: user._id.toString(),
  });
}

/**
 * Verifies a token and returns the current user. Used by the authenticate middleware and,
 * from Task 10, by the Socket.IO handshake. JWT errors (expired, bad signature) are thrown
 * as-is and mapped to 401 by errorHandler.
 */
export async function authenticateToken(token) {
  const payload = jwt.verify(token, env.JWT_SECRET, { algorithms: [JWT_ALGORITHM] });
  if (!mongoose.isValidObjectId(payload.sub)) throw invalidSession();

  const user = await User.findById(payload.sub);
  if (!user || !user.isActive || user.tokenVersion !== payload.tv) throw invalidSession();
  return user;
}

/** Self-registration always creates a Sales Rep (ADR-08). */
export async function register({ name, email, password }) {
  if (await User.exists({ email })) {
    throw ApiError.conflict('An account with this email already exists', [
      { field: 'email', message: 'is already registered' },
    ]);
  }
  const user = await User.create({ name, email, password, role: ROLES.SALES_REP });
  return { token: signToken(user), user };
}

export async function login({ email, password }) {
  const user = await User.findOne({ email }).select('+password');
  if (!user) {
    await bcrypt.compare(password, await getDummyHash());
    throw ApiError.unauthorized(INVALID_CREDENTIALS);
  }
  if (!(await user.comparePassword(password))) throw ApiError.unauthorized(INVALID_CREDENTIALS);
  // Checked after the password so the account state is only revealed to its owner.
  if (!user.isActive) throw ApiError.forbidden('This account has been deactivated');

  return { token: signToken(user), user };
}

/** Verifies the current password, stores the new one and invalidates every older token. */
export async function changePassword(userId, { currentPassword, newPassword }) {
  const user = await User.findById(userId).select('+password');
  if (!user) throw invalidSession();
  if (!(await user.comparePassword(currentPassword))) {
    throw ApiError.validation([{ field: 'currentPassword', message: 'is incorrect' }]);
  }

  user.password = newPassword;
  user.tokenVersion += 1;
  await user.save();
  return { token: signToken(user), user };
}
