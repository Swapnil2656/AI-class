import { Router } from 'express';
import { getHealth } from '../controllers/health.controller.js';

// Mounts every module router under /api. Module routers are added task by task.
const router = Router();

router.get('/health', getHealth);

export default router;
