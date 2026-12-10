import { Router } from 'express';
import * as campaigns from '../controllers/campaign.controller.js';
import { authenticate } from '../middleware/authenticate.js';
import { authorize } from '../middleware/authorize.js';
import { validate } from '../middleware/validate.js';
import { ROLES } from '../utils/constants.js';
import {
  accountParams,
  addAccountsSchema,
  createCampaignSchema,
  listCampaignsQuery,
  pageQuery,
  updateCampaignSchema,
} from '../validators/campaign.validator.js';
import { idParams } from '../validators/common.validator.js';

const { ADMIN, SALES_MANAGER, MARKETING_MANAGER } = ROLES;
// Sales Managers read campaigns; Sales Reps have no access (architecture §3.6).
const readers = authorize(ADMIN, SALES_MANAGER, MARKETING_MANAGER);
// Writers: the service also requires the campaign's creator or an Admin for changes.
const writers = authorize(ADMIN, MARKETING_MANAGER);

const router = Router();
router.use(authenticate);

router.get('/', readers, validate({ query: listCampaignsQuery }), campaigns.list);
router.post('/', writers, validate({ body: createCampaignSchema }), campaigns.create);

router.get('/:id', readers, validate({ params: idParams }), campaigns.getById);
router.put(
  '/:id',
  writers,
  validate({ params: idParams, body: updateCampaignSchema }),
  campaigns.update,
);
router.delete('/:id', writers, validate({ params: idParams }), campaigns.archive);

router.get(
  '/:id/matching-companies',
  writers,
  validate({ params: idParams, query: pageQuery }),
  campaigns.matchingCompanies,
);
router.get(
  '/:id/accounts',
  readers,
  validate({ params: idParams, query: pageQuery }),
  campaigns.listAccounts,
);
router.post(
  '/:id/accounts',
  writers,
  validate({ params: idParams, body: addAccountsSchema }),
  campaigns.addAccounts,
);
router.delete(
  '/:id/accounts/:companyId',
  writers,
  validate({ params: accountParams }),
  campaigns.removeAccount,
);

export default router;
