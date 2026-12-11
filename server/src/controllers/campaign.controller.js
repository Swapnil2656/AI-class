import * as campaignService from '../services/campaign.service.js';
import { created, ok } from '../utils/apiResponse.js';

export async function list(req, res) {
  const { campaigns, meta } = await campaignService.listCampaigns(req.validatedQuery);
  return ok(res, campaigns, meta);
}

export async function create(req, res) {
  return created(res, await campaignService.createCampaign(req.user, req.body));
}

export async function getById(req, res) {
  return ok(res, await campaignService.getCampaign(req.user, req.validatedParams.id));
}

export async function update(req, res) {
  return ok(res, await campaignService.updateCampaign(req.user, req.validatedParams.id, req.body));
}

export async function archive(req, res) {
  return ok(res, await campaignService.archiveCampaign(req.user, req.validatedParams.id));
}

export async function matchingCompanies(req, res) {
  const { companies, meta } = await campaignService.listMatchingCompanies(
    req.validatedParams.id,
    req.validatedQuery,
  );
  return ok(res, companies, meta);
}

export async function listAccounts(req, res) {
  const { accounts, meta } = await campaignService.listAccounts(
    req.validatedParams.id,
    req.validatedQuery,
  );
  return ok(res, accounts, meta);
}

export async function addAccounts(req, res) {
  return ok(
    res,
    await campaignService.addAccounts(req.user, req.validatedParams.id, req.body.companyIds),
  );
}

export async function removeAccount(req, res) {
  const { id, companyId } = req.validatedParams;
  return ok(res, await campaignService.removeAccount(req.user, id, companyId));
}
