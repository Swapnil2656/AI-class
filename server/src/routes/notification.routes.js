import { Router } from 'express';
import * as notifications from '../controllers/notification.controller.js';
import { authenticate } from '../middleware/authenticate.js';
import { validate } from '../middleware/validate.js';
import { idParams } from '../validators/common.validator.js';
import { listNotificationsQuery } from '../validators/notification.validator.js';

// Every user reads and updates only their own notifications.
const router = Router();
router.use(authenticate);

router.get('/', validate({ query: listNotificationsQuery }), notifications.list);
// Registered before /:id/read so "read-all" is never taken for an id.
router.patch('/read-all', notifications.markAllRead);
router.patch('/:id/read', validate({ params: idParams }), notifications.markRead);

export default router;
