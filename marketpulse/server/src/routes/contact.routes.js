import { Router } from 'express';
import * as contacts from '../controllers/contact.controller.js';
import { authenticate } from '../middleware/authenticate.js';
import { authorize } from '../middleware/authorize.js';
import { validate } from '../middleware/validate.js';
import { ROLE_VALUES, ROLES } from '../utils/constants.js';
import { idParams } from '../validators/common.validator.js';
import {
  createContactSchema,
  listContactsQuery,
  updateContactSchema,
} from '../validators/contact.validator.js';

const { ADMIN, SALES_MANAGER, SALES_REP } = ROLES;
const router = Router();

router.use(authenticate);

// Every role may read; contactScope narrows a Sales Rep to contacts of assigned companies.
router.get('/', authorize(...ROLE_VALUES), validate({ query: listContactsQuery }), contacts.list);
router.post(
  '/',
  authorize(ADMIN, SALES_MANAGER, SALES_REP),
  validate({ body: createContactSchema }),
  contacts.create,
);
router.get('/:id', authorize(...ROLE_VALUES), validate({ params: idParams }), contacts.getById);
router.put(
  '/:id',
  authorize(ADMIN, SALES_MANAGER, SALES_REP),
  validate({ params: idParams, body: updateContactSchema }),
  contacts.update,
);
router.delete(
  '/:id',
  authorize(ADMIN, SALES_MANAGER),
  validate({ params: idParams }),
  contacts.remove,
);

export default router;
