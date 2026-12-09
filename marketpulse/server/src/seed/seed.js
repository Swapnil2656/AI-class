// `npm run seed` — replaces the development database with the demo dataset.
import { env } from '../config/env.js';
import { connectDB, disconnectDB } from '../config/db.js';
import { logger } from '../utils/logger.js';
import { seedDatabase } from './seedData.js';

async function main() {
  if (env.NODE_ENV === 'production') {
    throw new Error('Refusing to seed: NODE_ENV is "production". The seed deletes all data.');
  }

  await connectDB(env.MONGODB_URI);
  try {
    logger.warn('Seeding: all existing MarketPulse data in this database will be replaced.');
    const { loginEmails, ...counts } = await seedDatabase({ password: env.SEED_DEFAULT_PASSWORD });

    logger.info('Seed complete:');
    for (const [collection, count] of Object.entries(counts)) {
      logger.info(`  ${collection.padEnd(17)} ${count}`);
    }
    logger.info('Demo logins (password = SEED_DEFAULT_PASSWORD from server/.env):');
    for (const line of loginEmails) logger.info(`  ${line}`);
  } finally {
    await disconnectDB();
  }
}

main().catch((error) => {
  logger.error(`Seed failed: ${error.message}`);
  process.exit(1);
});
