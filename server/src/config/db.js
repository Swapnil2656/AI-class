import mongoose from 'mongoose';
import { logger } from '../utils/logger.js';

// Reject query filters containing operators like $gt/$where that came from user input
// (docs/architecture.md §7.2). Code that needs an operator on user input must wrap it in
// mongoose.trusted().
mongoose.set('sanitizeFilter', true);
mongoose.set('strictQuery', true);

export async function connectDB(uri) {
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
  logger.info(`MongoDB connected: ${mongoose.connection.host}/${mongoose.connection.name}`);
}

export async function disconnectDB() {
  await mongoose.disconnect();
  logger.info('MongoDB disconnected');
}

export function isDBConnected() {
  return mongoose.connection.readyState === 1;
}
