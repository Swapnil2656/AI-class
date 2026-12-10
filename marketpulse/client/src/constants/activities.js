// Mirrors server/src/utils/constants.js EVENT_TYPES (architecture rule R9). Change both together.
// Points are not repeated here: scoring happens only on the server (SCORE-10).
export const EVENT_TYPES = Object.freeze({
  homepage_visit: {
    label: 'Homepage visit',
    icon: '⌂',
    tone: 'bg-slate-100 text-slate-700',
  },
  product_page_visit: {
    label: 'Product page visit',
    icon: '▦',
    tone: 'bg-blue-50 text-blue-700',
  },
  pricing_page_visit: {
    label: 'Pricing page visit',
    icon: '₹',
    tone: 'bg-amber-50 text-amber-800',
  },
  brochure_download: {
    label: 'Brochure download',
    icon: '↓',
    tone: 'bg-violet-50 text-violet-700',
  },
  contact_form_submission: {
    label: 'Enquiry form submitted',
    icon: '✉',
    tone: 'bg-green-50 text-green-700',
  },
  repeat_visit: {
    label: 'Returned for a new visit',
    icon: '↻',
    tone: 'bg-indigo-50 text-indigo-700',
  },
  // About and Contact page views: shown, never scored (decisions.md Q-08).
  page_view: { label: 'Page view', icon: '◦', tone: 'bg-slate-50 text-slate-500' },
});

export const EVENT_TYPE_VALUES = Object.freeze(Object.keys(EVENT_TYPES));

export const eventLabel = (type) =>
  EVENT_TYPES[type]?.label ?? type.replaceAll('_', ' ').replace(/^./, (c) => c.toUpperCase());
