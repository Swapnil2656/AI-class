import { Router } from 'express';
import * as analytics from '../controllers/analytics.controller.js';
import { authenticate } from '../middleware/authenticate.js';

// Every role has a dashboard; the service shapes it to the caller's role and scope.
const router = Router();
router.use(authenticate);

router.get('/dashboard', analytics.dashboard);

export default router;
