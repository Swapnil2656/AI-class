import { Router } from 'express';
import * as companies from '../controllers/company.controller.js';
import { authenticate } from '../middleware/authenticate.js';
import { authorize } from '../middleware/authorize.js';
import { validate } from '../middleware/validate.js';
import { ROLE_VALUES, ROLES } from '../utils/constants.js';
import { idParams } from '../validators/common.validator.js';
import {
  createCompanySchema,
  listCompaniesQuery,
  updateCompanySchema,
} from '../validators/company.validator.js';

const { ADMIN, SALES_MANAGER } = ROLES;
const router = Router();

router.use(authenticate);

// Every role may read companies; companyScope narrows a Sales Rep to their assigned ones.
router.get('/', authorize(...ROLE_VALUES), validate({ query: listCompaniesQuery }), companies.list);
router.post(
  '/',
  authorize(ADMIN, SALES_MANAGER),
  validate({ body: createCompanySchema }),
  companies.create,
);

// Declared before /:id so "filters" is never treated as an id.
router.get('/filters', authorize(...ROLE_VALUES), companies.filterOptions);

router.get('/:id', authorize(...ROLE_VALUES), validate({ params: idParams }), companies.getById);
router.put(
  '/:id',
  authorize(ADMIN, SALES_MANAGER),
  validate({ params: idParams, body: updateCompanySchema }),
  companies.update,
);
// Q-06: only Admins archive companies.
router.delete('/:id', authorize(ADMIN), validate({ params: idParams }), companies.archive);

export default router;
