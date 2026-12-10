/**
 * Decides whether the demo seed may run. Returns null when it may, otherwise the reason.
 *
 * - `npm run seed` (development, test): always allowed; it replaces every record.
 * - `npm run seed:production`: only with NODE_ENV=production and only on an empty database,
 *   so it can load the demo data once (Task 13) but never wipe real records.
 */
export function seedRefusal({ nodeEnv, production, existingUsers }) {
  if (!production) {
    return nodeEnv === 'production'
      ? 'Refusing to seed: NODE_ENV is "production". The seed deletes all data. ' +
          'Use `npm run seed:production` to load demo data into an empty production database.'
      : null;
  }
  if (nodeEnv !== 'production') {
    return 'Refusing to seed: `seed:production` needs NODE_ENV=production. Use `npm run seed` for development.';
  }
  if (existingUsers > 0) {
    return `Refusing to seed: the production database already has ${existingUsers} user(s). The production seed only runs once, on an empty database.`;
  }
  return null;
}
