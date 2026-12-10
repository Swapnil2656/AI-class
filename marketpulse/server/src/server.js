import http from 'node:http';
import { env } from './config/env.js';
import { connectDB, disconnectDB } from './config/db.js';
import { createApp } from './app.js';
import { scheduleTaskReminders } from './jobs/taskReminders.job.js';
import { closeSocket, initSocket } from './sockets/index.js';
import { logger } from './utils/logger.js';

const SHUTDOWN_TIMEOUT_MS = 10_000;

async function start() {
  await connectDB(env.MONGODB_URI);

  const server = http.createServer(createApp());
  // Socket.IO shares the HTTP server; jobs run in this process (ADR-10). Tests never load
  // server.js and call the job's handler directly instead.
  initSocket(server);
  const reminders = env.NODE_ENV === 'test' ? null : scheduleTaskReminders();
  server.listen(env.PORT, () => {
    logger.info(`MarketPulse API listening on http://localhost:${env.PORT} (${env.NODE_ENV})`);
  });

  let shuttingDown = false;
  const shutdown = (signal) => {
    if (shuttingDown) return;
    shuttingDown = true;
    logger.info(`${signal} received, shutting down`);

    // Force exit if open connections keep the server from closing.
    setTimeout(() => process.exit(1), SHUTDOWN_TIMEOUT_MS).unref();

    reminders?.stop();
    // Disconnects every socket, then closes the HTTP server.
    closeSocket().then(async () => {
      await disconnectDB();
      process.exit(0);
    });
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

start().catch((error) => {
  logger.error('Failed to start the server:', error.message);
  process.exit(1);
});
