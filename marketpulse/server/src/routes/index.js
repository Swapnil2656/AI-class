import { Router } from 'express';
import { getHealth } from '../controllers/health.controller.js';
import activityRoutes from './activity.routes.js';
import campaignRoutes from './campaign.routes.js';
import authRoutes from './auth.routes.js';
import companyRoutes from './company.routes.js';
import contactRoutes from './contact.routes.js';
import leadRoutes from './lead.routes.js';
import userRoutes from './user.routes.js';

// Mounts every module router under /api. Module routers are added task by task.
const router = Router();

router.get('/health', getHealth);
router.use('/auth', authRoutes);
router.use('/users', userRoutes);
router.use('/companies', companyRoutes);
router.use('/contacts', contactRoutes);
router.use('/leads', leadRoutes);
router.use('/activities', activityRoutes);
router.use('/campaigns', campaignRoutes);

export default router;
