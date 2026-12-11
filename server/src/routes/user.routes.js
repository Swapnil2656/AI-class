import { Router } from 'express';
import * as users from '../controllers/user.controller.js';
import { authenticate } from '../middleware/authenticate.js';
import { authorize } from '../middleware/authorize.js';
import { validate } from '../middleware/validate.js';
import { ROLES } from '../utils/constants.js';
import { idParams } from '../validators/common.validator.js';
import {
  createUserSchema,
  listUsersQuery,
  updateProfileSchema,
  updateUserSchema,
} from '../validators/user.validator.js';

const { ADMIN, SALES_MANAGER } = ROLES;
const router = Router();

router.use(authenticate);

router.get('/', authorize(ADMIN, SALES_MANAGER), validate({ query: listUsersQuery }), users.list);
router.post('/', authorize(ADMIN), validate({ body: createUserSchema }), users.create);

// Declared before /:id so "me" is never treated as an id.
router.put('/me', validate({ body: updateProfileSchema }), users.updateMe);

router.get('/:id', authorize(ADMIN), validate({ params: idParams }), users.getById);
router.put(
  '/:id',
  authorize(ADMIN),
  validate({ params: idParams, body: updateUserSchema }),
  users.update,
);
router.delete('/:id', authorize(ADMIN), validate({ params: idParams }), users.deactivate);

export default router;
