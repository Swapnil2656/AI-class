// Shared by the create-lead modal and the lead details form.

export const LEAD_FORM_FIELDS = [
  'title',
  'company',
  'contact',
  'status',
  'estimatedValue',
  'nextFollowUpAt',
  'assignedTo',
];

/** Keeps a current assignee or contact selectable even when it is not in the loaded list. */
export function withCurrent(items, current) {
  if (!current || items.some((item) => item._id === current._id)) return items;
  return [current, ...items];
}
