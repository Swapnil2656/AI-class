/* eslint-disable no-console -- this module is the single place allowed to write to the console */

// Minimal logger so application code never calls console directly (AGENTS.md §4).
// Silent under NODE_ENV=test to keep test output readable.
const isSilent = () => process.env.NODE_ENV === 'test';

export const logger = {
  info: (...args) => {
    if (!isSilent()) console.log('[info]', ...args);
  },
  warn: (...args) => {
    if (!isSilent()) console.warn('[warn]', ...args);
  },
  error: (...args) => {
    if (!isSilent()) console.error('[error]', ...args);
  },
};
