import { Router } from 'express';
import * as activities from '../controllers/activity.controller.js';
import { authenticate } from '../middleware/authenticate.js';
import { authorize } from '../middleware/authorize.js';
import { trackingLimiter } from '../middleware/rateLimiters.js';
import { trackingKey } from '../middleware/trackingKey.js';
import { validate } from '../middleware/validate.js';
import { ROLE_VALUES } from '../utils/constants.js';
import {
  identifySchema,
  listActivitiesQuery,
  recordActivitySchema,
} from '../validators/activity.validator.js';

const router = Router();

// Public tracking endpoints for the demo site: no JWT, a site key, rate limited (ADR-09).
// The limiter runs first so requests with a wrong key count towards the limit too.
router.post(
  '/',
  trackingLimiter,
  trackingKey,
  validate({ body: recordActivitySchema }),
  activities.record,
);
router.post(
  '/identify',
  trackingLimiter,
  trackingKey,
  validate({ body: identifySchema }),
  activities.identify,
);

// Company timelines; activityScope narrows a Sales Rep to assigned companies.
router.get(
  '/',
  authenticate,
  authorize(...ROLE_VALUES),
  validate({ query: listActivitiesQuery }),
  activities.list,
);

export default router;
