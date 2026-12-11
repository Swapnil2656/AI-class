import { ROLES } from './roles.js';

// Same rules as server/src/routes/contact.routes.js (architecture §3.6).
const { ADMIN, SALES_MANAGER, SALES_REP } = ROLES;
export const canEditContacts = (role) => [ADMIN, SALES_MANAGER, SALES_REP].includes(role);
export const canDeleteContacts = (role) => [ADMIN, SALES_MANAGER].includes(role);
