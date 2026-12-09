import { passwordHashRounds, User } from '../../src/models/index.js';
import { useTestDatabase } from '../helpers/db.js';
import {
  expectDuplicateKey,
  expectValidationError,
  objectId,
  userData,
} from '../helpers/factories.js';

useTestDatabase();

describe('User model', () => {
  it('requires name, email, password and role', async () => {
    await expectValidationError(new User({}).validate(), ['name', 'email', 'password', 'role']);
  });

  it('rejects an unknown role and an invalid email', async () => {
    await expectValidationError(new User(userData({ role: 'owner', email: 'nope' })).validate(), [
      'role',
      'email',
    ]);
  });

  it('uses cost 12 outside tests', () => {
    const original = process.env.NODE_ENV;
    process.env.NODE_ENV = 'production';
    expect(passwordHashRounds()).toBe(12);
    process.env.NODE_ENV = original;
    expect(passwordHashRounds()).toBe(4);
  });

  it('stores a bcrypt hash, not the password', async () => {
    await User.create(userData());
    const saved = await User.findOne({ email: 'asha@marketpulse.test' }).select('+password');
    expect(saved.password).toMatch(/^\$2b\$04\$/);
    expect(await saved.comparePassword('correct-horse-battery')).toBe(true);
    expect(await saved.comparePassword('wrong-password')).toBe(false);
  });

  it('does not re-hash when other fields change', async () => {
    const user = await User.create(userData());
    const hash = user.password;
    user.name = 'Asha R.';
    await user.save();
    expect(user.password).toBe(hash);
  });

  it('never returns password unless selected, and never serialises password or tokenVersion', async () => {
    await User.create(userData());
    const plain = await User.findOne({ email: 'asha@marketpulse.test' });
    expect(plain.password).toBeUndefined();

    const withPassword = await User.findOne({ email: 'asha@marketpulse.test' }).select('+password');
    const json = withPassword.toJSON();
    expect(json).not.toHaveProperty('password');
    expect(json).not.toHaveProperty('tokenVersion');
    expect(json).not.toHaveProperty('__v');
    expect(json).toMatchObject({ name: 'Asha Rao', role: 'sales_rep', isActive: true });
  });

  it('lowercases email and rejects duplicates', async () => {
    await User.create(userData({ email: 'Asha@MarketPulse.test' }));
    await expectDuplicateKey(User.create(userData({ email: 'asha@marketpulse.test' })));
  });

  it('only allows a manager on sales reps', async () => {
    await expect(new User(userData({ manager: objectId() })).validate()).resolves.toBeUndefined();
    await expectValidationError(
      new User(userData({ role: 'marketing_manager', manager: objectId() })).validate(),
      ['manager'],
    );
  });
});
