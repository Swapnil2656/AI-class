// `npm run seed` — replaces the development database with the demo dataset.
// `npm run seed:production` — loads the same dataset once into an EMPTY production database.
import { env } from '../config/env.js';
import { connectDB, disconnectDB } from '../config/db.js';
import { User } from '../models/index.js';
import { logger } from '../utils/logger.js';
import { seedDatabase } from './seedData.js';
import { seedRefusal } from './seedGuard.js';

const production = process.argv.includes('--production');

async function main() {
  // Checked before connecting, so a wrong NODE_ENV never touches any database.
  const early = seedRefusal({ nodeEnv: env.NODE_ENV, production, existingUsers: 0 });
  if (early) throw new Error(early);

  await connectDB(env.MONGODB_URI);
  try {
    if (production) {
      const refusal = seedRefusal({
        nodeEnv: env.NODE_ENV,
        production,
        existingUsers: await User.countDocuments(),
      });
      if (refusal) throw new Error(refusal);
      logger.warn('Seeding the empty production database with the demo dataset.');
    } else {
      logger.warn('Seeding: all existing MarketPulse data in this database will be replaced.');
    }
    const { loginEmails, ...counts } = await seedDatabase({ password: env.SEED_DEFAULT_PASSWORD });

    logger.info('Seed complete:');
    for (const [collection, count] of Object.entries(counts)) {
      logger.info(`  ${collection.padEnd(17)} ${count}`);
    }
    logger.info('Demo logins (password = SEED_DEFAULT_PASSWORD):');
    for (const line of loginEmails) logger.info(`  ${line}`);
  } finally {
    await disconnectDB();
  }
}

main().catch((error) => {
  logger.error(`Seed failed: ${error.message}`);
  process.exit(1);
});
