import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { env } from './config/env.js';
import apiRoutes from './routes/index.js';
import { notFound } from './middleware/notFound.js';
import { errorHandler } from './middleware/errorHandler.js';

const JSON_BODY_LIMIT = '100kb';

/**
 * Builds the Express app without opening a port, so tests can import it
 * (docs/architecture.md §2, §1.6).
 */
export function createApp() {
  const app = express();

  // Behind the hosting provider's proxy, so rate limiting sees the real client IP.
  if (env.NODE_ENV === 'production') app.set('trust proxy', 1);

  app.use(helmet());
  app.use(
    cors({
      // Allow the SPA and the demo site. Requests without an Origin header
      // (Postman, curl, server-to-server) are allowed; other browser origins get no CORS headers.
      origin: (origin, callback) =>
        callback(null, !origin || [env.CLIENT_URL, env.DEMO_SITE_URL].includes(origin)),
    }),
  );
  app.use(express.json({ limit: JSON_BODY_LIMIT }));

  if (env.NODE_ENV !== 'test') {
    app.use(morgan(env.NODE_ENV === 'production' ? 'combined' : 'dev'));
  }

  app.use('/api', apiRoutes);

  app.use(notFound);
  app.use(errorHandler);

  return app;
}
