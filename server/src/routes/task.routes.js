import { Router } from 'express';
import * as tasks from '../controllers/task.controller.js';
import { authenticate } from '../middleware/authenticate.js';
import { validate } from '../middleware/validate.js';
import { idParams } from '../validators/common.validator.js';
import {
  createTaskSchema,
  listTasksQuery,
  updateTaskSchema,
} from '../validators/task.validator.js';

// Every role has tasks; task.service scopes them (own, own team, or all for Admin).
const router = Router();
router.use(authenticate);

router.get('/', validate({ query: listTasksQuery }), tasks.list);
router.post('/', validate({ body: createTaskSchema }), tasks.create);
router.get('/:id', validate({ params: idParams }), tasks.getById);
router.put('/:id', validate({ params: idParams, body: updateTaskSchema }), tasks.update);
router.delete('/:id', validate({ params: idParams }), tasks.remove);

export default router;
