import * as contactService from '../services/contact.service.js';
import { created, ok } from '../utils/apiResponse.js';

export async function list(req, res) {
  const { contacts, meta } = await contactService.listContacts(req.user, req.validatedQuery);
  return ok(res, contacts, meta);
}

export async function create(req, res) {
  return created(res, await contactService.createContact(req.user, req.body));
}

export async function getById(req, res) {
  return ok(res, await contactService.getContact(req.user, req.validatedParams.id));
}

export async function update(req, res) {
  return ok(res, await contactService.updateContact(req.user, req.validatedParams.id, req.body));
}

export async function remove(req, res) {
  return ok(res, await contactService.deleteContact(req.user, req.validatedParams.id));
}
