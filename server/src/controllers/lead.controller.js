import * as leadService from '../services/lead.service.js';
import { created, ok } from '../utils/apiResponse.js';

export async function list(req, res) {
  const { leads, meta } = await leadService.listLeads(req.user, req.validatedQuery);
  return ok(res, leads, meta);
}

export async function create(req, res) {
  return created(res, await leadService.createLead(req.user, req.body));
}

export async function getById(req, res) {
  return ok(res, await leadService.getLead(req.user, req.validatedParams.id));
}

export async function update(req, res) {
  return ok(res, await leadService.updateLead(req.user, req.validatedParams.id, req.body));
}

export async function addNote(req, res) {
  return created(res, await leadService.addNote(req.user, req.validatedParams.id, req.body.text));
}

export async function remove(req, res) {
  return ok(res, await leadService.deleteLead(req.user, req.validatedParams.id));
}
