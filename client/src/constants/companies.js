import { ROLES } from './roles.js';

// Mirrors server/src/utils/constants.js (architecture rule R9). Change both together.
export const COMPANY_SIZES = Object.freeze(['Small', 'Medium', 'Large']);
export const COMPANY_STATUSES = Object.freeze(['Prospect', 'Customer', 'Inactive']);
export const INTENT_LEVELS = Object.freeze(['Low', 'Medium', 'High']);

export const COMPANY_SIZE_HINTS = Object.freeze({
  Small: 'Under 50 employees',
  Medium: '50–249 employees',
  Large: '250+ employees',
});

export const STATUS_TONES = Object.freeze({
  Prospect: 'blue',
  Customer: 'green',
  Inactive: 'gray',
});
export const INTENT_TONES = Object.freeze({ Low: 'gray', Medium: 'yellow', High: 'red' });

// Same rules as server/src/routes/company.routes.js (architecture §3.6, decisions.md Q-06).
const MANAGERS = [ROLES.ADMIN, ROLES.SALES_MANAGER];
export const canManageCompanies = (role) => MANAGERS.includes(role);
export const canArchiveCompanies = (role) => role === ROLES.ADMIN;
