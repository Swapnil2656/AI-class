import * as companyService from '../services/company.service.js';
import { created, ok } from '../utils/apiResponse.js';

export async function list(req, res) {
  const { companies, meta } = await companyService.listCompanies(req.user, req.validatedQuery);
  return ok(res, companies, meta);
}

export async function filterOptions(req, res) {
  return ok(res, await companyService.listFilterOptions(req.user));
}

export async function create(req, res) {
  return created(res, await companyService.createCompany(req.body));
}

export async function getById(req, res) {
  return ok(res, await companyService.getCompany(req.user, req.validatedParams.id));
}

export async function update(req, res) {
  return ok(res, await companyService.updateCompany(req.user, req.validatedParams.id, req.body));
}

export async function archive(req, res) {
  return ok(res, await companyService.archiveCompany(req.user, req.validatedParams.id));
}
