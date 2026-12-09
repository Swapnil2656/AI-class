import { ROLES } from './roles.js';

// Mirrors server/src/utils/constants.js LEAD_STATUSES (architecture rule R9). Change both together.
export const LEAD_STATUSES = Object.freeze([
  'New',
  'Contacted',
  'Qualified',
  'Proposal',
  'Negotiation',
  'Converted',
  'Lost',
]);

export const LEAD_STATUS_TONES = Object.freeze({
  New: 'gray',
  Contacted: 'blue',
  Qualified: 'purple',
  Proposal: 'yellow',
  Negotiation: 'yellow',
  Converted: 'green',
  Lost: 'red',
});

// Matches the server's list filter value for leads without an owner.
export const UNASSIGNED = 'unassigned';

// Same rules as server/src/services/lead.service.js and lead.routes.js (architecture §3.6).
const { ADMIN, SALES_MANAGER } = ROLES;
export const canAssignLeads = (role) => [ADMIN, SALES_MANAGER].includes(role);
export const canDeleteLeads = (role) => [ADMIN, SALES_MANAGER].includes(role);
