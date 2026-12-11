import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { connectDB, disconnectDB } from '../../src/config/db.js';

// The first run downloads a MongoDB binary, which can take a while.
const START_TIMEOUT_MS = 120_000;

/**
 * Call at the top of an integration test file that needs a database:
 * starts an in-memory MongoDB, clears every collection after each test, stops it at the end.
 */
export function useTestDatabase() {
  let mongod;

  beforeAll(async () => {
    mongod = await MongoMemoryServer.create();
    await connectDB(mongod.getUri());
    // Build every registered model's indexes first, so unique constraints are enforced in tests.
    await Promise.all(mongoose.modelNames().map((name) => mongoose.model(name).init()));
  }, START_TIMEOUT_MS);

  afterEach(async () => {
    const collections = await mongoose.connection.db.collections();
    await Promise.all(collections.map((collection) => collection.deleteMany({})));
  });

  afterAll(async () => {
    await disconnectDB();
    await mongod?.stop();
  });
}
