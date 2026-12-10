// Where a notification leads (Notification.entityType + entityId, architecture §4.3).
const ENTITY_PATHS = Object.freeze({
  company: (id) => `/companies/${id}`,
  lead: (id) => `/leads/${id}`,
  campaign: (id) => `/campaigns/${id}`,
  task: () => '/tasks',
});

export const notificationLink = (notification) =>
  ENTITY_PATHS[notification.entityType]?.(notification.entityId) ?? null;

// The query key prefix each entity's data lives under, refreshed when a live notification arrives.
export const ENTITY_QUERY_KEYS = Object.freeze({
  company: ['companies'],
  lead: ['leads'],
  campaign: ['campaigns'],
  task: ['tasks'],
});
