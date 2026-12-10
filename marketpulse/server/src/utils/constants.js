// Single source of truth for enums and score weights (docs/architecture.md R9).
// The client mirrors these in client/src/constants/ — change both together.

export const ROLES = Object.freeze({
  ADMIN: 'admin',
  SALES_MANAGER: 'sales_manager',
  SALES_REP: 'sales_rep',
  MARKETING_MANAGER: 'marketing_manager',
});
export const ROLE_VALUES = Object.freeze(Object.values(ROLES));

// bcrypt cost factor for password hashing (docs/architecture.md ADR-07).
export const BCRYPT_SALT_ROUNDS = 12;
// Only under NODE_ENV=test, so suites that create many users stay fast.
export const BCRYPT_TEST_SALT_ROUNDS = 4;

export const COMPANY_SIZES = Object.freeze(['Small', 'Medium', 'Large']);
// Company size derived from employee count (decisions.md A-02): Small < 50, Medium 50–249, Large ≥ 250.
export const COMPANY_SIZE_THRESHOLDS = Object.freeze({ MEDIUM_MIN: 50, LARGE_MIN: 250 });
export const COMPANY_STATUSES = Object.freeze(['Prospect', 'Customer', 'Inactive']);

export const LEAD_STATUSES = Object.freeze([
  'New',
  'Contacted',
  'Qualified',
  'Proposal',
  'Negotiation',
  'Converted',
  'Lost',
]);
export const CLOSED_LEAD_STATUSES = Object.freeze(['Converted', 'Lost']);
export const LEAD_SOURCES = Object.freeze(['manual', 'website_enquiry']);

export const TASK_STATUSES = Object.freeze(['Pending', 'In Progress', 'Completed', 'Overdue']);
export const CAMPAIGN_STATUSES = Object.freeze(['Draft', 'Active', 'Completed']);

export const EVENT_TYPES = Object.freeze({
  HOMEPAGE_VISIT: 'homepage_visit',
  PRODUCT_PAGE_VISIT: 'product_page_visit',
  PRICING_PAGE_VISIT: 'pricing_page_visit',
  BROCHURE_DOWNLOAD: 'brochure_download',
  CONTACT_FORM_SUBMISSION: 'contact_form_submission',
  REPEAT_VISIT: 'repeat_visit',
  // About and Contact page views: shown in the timeline, worth no points (decisions.md Q-08).
  PAGE_VIEW: 'page_view',
});
export const EVENT_TYPE_VALUES = Object.freeze(Object.values(EVENT_TYPES));
// repeat_visit is derived by the server and must never be accepted from the tracker.
export const CLIENT_EVENT_TYPES = Object.freeze(
  EVENT_TYPE_VALUES.filter((type) => type !== EVENT_TYPES.REPEAT_VISIT),
);

// Spec Module 5 weights.
export const SCORE_WEIGHTS = Object.freeze({
  [EVENT_TYPES.HOMEPAGE_VISIT]: 5,
  [EVENT_TYPES.PRODUCT_PAGE_VISIT]: 10,
  [EVENT_TYPES.PRICING_PAGE_VISIT]: 20,
  [EVENT_TYPES.BROCHURE_DOWNLOAD]: 15,
  [EVENT_TYPES.CONTACT_FORM_SUBMISSION]: 30,
  [EVENT_TYPES.REPEAT_VISIT]: 10,
  [EVENT_TYPES.PAGE_VIEW]: 0,
});
export const MAX_INTENT_SCORE = 100;

// Enquiries from these email domains are personal, so the domain never names a company
// (no Prospect is auto-created for them — decisions.md Q-04).
export const FREE_EMAIL_DOMAINS = Object.freeze([
  'gmail.com',
  'googlemail.com',
  'yahoo.com',
  'yahoo.co.in',
  'outlook.com',
  'hotmail.com',
  'live.com',
  'msn.com',
  'icloud.com',
  'me.com',
  'aol.com',
  'proton.me',
  'protonmail.com',
  'rediffmail.com',
  'zoho.com',
  'gmx.com',
  'yandex.com',
]);

export const INTENT_LEVELS = Object.freeze(['Low', 'Medium', 'High']);
// Spec Module 5: 0–39 Low, 40–69 Medium, 70–100 High.
export const INTENT_THRESHOLDS = Object.freeze({ MEDIUM_MIN: 40, HIGH_MIN: 70 });

// Records a notification can link to (Notification.entityType).
export const NOTIFICATION_ENTITY_TYPES = Object.freeze(['company', 'lead', 'task', 'campaign']);

export const NOTIFICATION_TYPES = Object.freeze([
  'high_intent_company',
  'lead_assigned',
  'lead_status_changed',
  'task_due_soon',
  'campaign_target_reached',
]);
