import { Router } from 'express';
import * as leads from '../controllers/lead.controller.js';
import { authenticate } from '../middleware/authenticate.js';
import { authorize } from '../middleware/authorize.js';
import { validate } from '../middleware/validate.js';
import { ROLES } from '../utils/constants.js';
import { idParams } from '../validators/common.validator.js';
import {
  addNoteSchema,
  createLeadSchema,
  listLeadsQuery,
  updateLeadSchema,
} from '../validators/lead.validator.js';

const { ADMIN, SALES_MANAGER, SALES_REP } = ROLES;
const SALES = [ADMIN, SALES_MANAGER, SALES_REP];
const router = Router();

// Marketing Managers have no access to leads (architecture §3.6); leadScope narrows the rest.
router.use(authenticate, authorize(...SALES));

router.get('/', validate({ query: listLeadsQuery }), leads.list);
router.post('/', validate({ body: createLeadSchema }), leads.create);
router.get('/:id', validate({ params: idParams }), leads.getById);
router.put('/:id', validate({ params: idParams, body: updateLeadSchema }), leads.update);
router.delete(
  '/:id',
  authorize(ADMIN, SALES_MANAGER),
  validate({ params: idParams }),
  leads.remove,
);
router.post('/:id/notes', validate({ params: idParams, body: addNoteSchema }), leads.addNote);

export default router;
