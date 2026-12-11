// Mirrors server/src/utils/constants.js ROLES (architecture rule R9). Change both together.
export const ROLES = Object.freeze({
  ADMIN: 'admin',
  SALES_MANAGER: 'sales_manager',
  SALES_REP: 'sales_rep',
  MARKETING_MANAGER: 'marketing_manager',
});
export const ROLE_VALUES = Object.freeze(Object.values(ROLES));

export const ROLE_LABELS = Object.freeze({
  [ROLES.ADMIN]: 'Admin',
  [ROLES.SALES_MANAGER]: 'Sales Manager',
  [ROLES.SALES_REP]: 'Sales Rep',
  [ROLES.MARKETING_MANAGER]: 'Marketing Manager',
});

export const ALL_ROLES = ROLE_VALUES;
