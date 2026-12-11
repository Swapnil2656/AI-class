import { ROLES } from './roles.js';

// Mirrors server/src/utils/constants.js CAMPAIGN_STATUSES (architecture rule R9).
export const CAMPAIGN_STATUSES = Object.freeze(['Draft', 'Active', 'Completed']);
export const CAMPAIGN_STATUS_TONES = Object.freeze({
  Draft: 'gray',
  Active: 'green',
  Completed: 'blue',
});

// Same rules as server/src/routes/campaign.routes.js: Admins and Marketing Managers create
// campaigns; changing one also needs its creator or an Admin (the server sends `canEdit`).
export const canCreateCampaigns = (role) =>
  role === ROLES.ADMIN || role === ROLES.MARKETING_MANAGER;
