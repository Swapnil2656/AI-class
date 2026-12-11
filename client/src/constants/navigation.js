import { ALL_ROLES, ROLES } from './roles.js';

const { ADMIN, SALES_MANAGER, SALES_REP, MARKETING_MANAGER } = ROLES;

/**
 * Which roles may open each page (docs/architecture.md §3.6). The sidebar and RoleRoute both
 * read this, so a hidden menu item and a blocked URL can never disagree. The server enforces
 * the same rules; this only controls navigation.
 */
export const PAGE_ACCESS = Object.freeze({
  dashboard: ALL_ROLES,
  companies: ALL_ROLES,
  contacts: ALL_ROLES,
  leads: [ADMIN, SALES_MANAGER, SALES_REP],
  campaigns: [ADMIN, SALES_MANAGER, MARKETING_MANAGER],
  tasks: ALL_ROLES,
  notifications: ALL_ROLES,
  users: [ADMIN],
  profile: ALL_ROLES,
});

export const NAV_ITEMS = Object.freeze([
  { to: '/dashboard', label: 'Dashboard', page: 'dashboard', icon: 'dashboard' },
  { to: '/companies', label: 'Companies', page: 'companies', icon: 'companies' },
  { to: '/contacts', label: 'Contacts', page: 'contacts', icon: 'contacts' },
  { to: '/leads', label: 'Leads', page: 'leads', icon: 'leads' },
  { to: '/campaigns', label: 'Campaigns', page: 'campaigns', icon: 'campaigns' },
  { to: '/tasks', label: 'Tasks', page: 'tasks', icon: 'tasks' },
  { to: '/users', label: 'Users', page: 'users', icon: 'users' },
]);

export const canAccessPage = (role, page) => PAGE_ACCESS[page]?.includes(role) ?? false;

export const navItemsFor = (role) => NAV_ITEMS.filter((item) => canAccessPage(role, item.page));
