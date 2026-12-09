import { fileURLToPath } from 'node:url';
import { z } from 'zod';
import { logger } from '../utils/logger.js';

// Variables documented in docs/architecture.md §7.4 and server/.env.example.
const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(5000),
  MONGODB_URI: z.string().min(1, 'is required'),
  JWT_SECRET: z.string().min(32, 'must be at least 32 characters'),
  JWT_EXPIRES_IN: z.string().min(1).default('8h'),
  CLIENT_URL: z.url('must be a valid URL'),
  DEMO_SITE_URL: z.url('must be a valid URL'),
  TRACKING_SITE_KEY: z.string().min(1, 'is required'),
  SEED_DEFAULT_PASSWORD: z.string().optional(),
  LLM_API_KEY: z.string().optional(),
});

/**
 * Validates raw environment values. Throws an Error listing every problem.
 * Pure function so it can be unit-tested without touching process.env.
 */
export function parseEnv(raw) {
  const result = envSchema.safeParse(raw);
  if (!result.success) {
    const problems = result.error.issues.map((issue) => {
      const name = issue.path.join('.');
      const message =
        issue.code === 'invalid_type' && raw[name] === undefined ? 'is required' : issue.message;
      return `  - ${name} ${message}`;
    });
    throw new Error(`Invalid environment configuration:\n${problems.join('\n')}`);
  }
  return Object.freeze(result.data);
}

function loadEnvFile() {
  // Tests provide their own values (tests/setup/env.js); never read a developer's .env there.
  if (process.env.NODE_ENV === 'test') return;
  try {
    // Built into Node.js (no dotenv dependency). Existing process.env values are not overwritten.
    process.loadEnvFile(fileURLToPath(new URL('../../.env', import.meta.url)));
  } catch (error) {
    if (error.code !== 'ENOENT') throw error; // No .env file is fine (e.g. hosted environments).
  }
}

function loadEnv() {
  loadEnvFile();
  try {
    return parseEnv(process.env);
  } catch (error) {
    logger.error(
      `${error.message}\nCopy server/.env.example to server/.env and fill in the values.`,
    );
    process.exit(1);
  }
}

export const env = loadEnv();
