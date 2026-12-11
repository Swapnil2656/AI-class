import { User } from '../../src/models/index.js';
import { signToken } from '../../src/services/auth.service.js';

export const TEST_PASSWORD = 'Password123';
let counter = 0;

/** Creates a user with the given role and returns it with a valid token. */
export async function createUserWithToken(role, overrides = {}) {
  counter += 1;
  const user = await User.create({
    name: `${role} user ${counter}`,
    email: `${role}.${counter}@marketpulse.test`,
    password: TEST_PASSWORD,
    role,
    ...overrides,
  });
  return { user, token: signToken(user) };
}

export const bearer = (token) => ({ Authorization: `Bearer ${token}` });
