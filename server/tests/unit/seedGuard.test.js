import { seedRefusal } from '../../src/seed/seedGuard.js';

describe('seedRefusal', () => {
  it.each(['development', 'test'])('allows the normal seed when NODE_ENV is %s', (nodeEnv) => {
    expect(seedRefusal({ nodeEnv, production: false, existingUsers: 6 })).toBeNull();
  });

  it('refuses the normal seed in production and points to seed:production', () => {
    expect(seedRefusal({ nodeEnv: 'production', production: false, existingUsers: 0 })).toMatch(
      /NODE_ENV is "production".*seed:production/,
    );
  });

  it('refuses seed:production outside production', () => {
    expect(seedRefusal({ nodeEnv: 'development', production: true, existingUsers: 0 })).toMatch(
      /needs NODE_ENV=production/,
    );
  });

  it('refuses seed:production when the database already has users', () => {
    expect(seedRefusal({ nodeEnv: 'production', production: true, existingUsers: 1 })).toMatch(
      /already has 1 user/,
    );
  });

  it('allows seed:production on an empty production database', () => {
    expect(seedRefusal({ nodeEnv: 'production', production: true, existingUsers: 0 })).toBeNull();
  });
});
