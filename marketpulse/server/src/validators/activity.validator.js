import { z } from 'zod';
import { CLIENT_EVENT_TYPES, EVENT_TYPE_VALUES, EVENT_TYPES } from '../utils/constants.js';
import { email, objectId, pageParams, personName, phone } from './common.validator.js';

// Tracker ids are crypto.randomUUID() values (demo-site/js/tracker.js).
const uuid = z.uuid('must be a UUID');
const page = z.string().trim().max(500).optional();
// A website or bare domain the visitor was identified as; resolved on the server.
const domain = z.string().trim().min(1).max(253);
const optionalText = (max) => z.string().trim().max(max).optional();

const base = {
  eventId: uuid,
  visitorId: uuid,
  sessionId: uuid,
  page,
  domain: domain.optional(),
};

const PLAIN_EVENT_TYPES = CLIENT_EVENT_TYPES.filter(
  (type) => type !== EVENT_TYPES.CONTACT_FORM_SUBMISSION,
);

// Page and brochure events carry only a little context.
const plainEvent = z.strictObject({
  ...base,
  eventType: z.enum(PLAIN_EVENT_TYPES),
  metadata: z
    .strictObject({
      title: optionalText(200),
      referrer: optionalText(500),
      file: optionalText(200),
    })
    .optional(),
});

// The enquiry form (Task 07 requirement 2); its fields become the contact and lead.
const formEvent = z.strictObject({
  ...base,
  eventType: z.literal(EVENT_TYPES.CONTACT_FORM_SUBMISSION),
  metadata: z.strictObject({
    name: personName,
    email,
    phone: phone.optional().or(z.literal('')),
    companyName: optionalText(150),
    message: optionalText(1000),
  }),
});

/**
 * POST /api/activities. `repeat_visit` is derived by the server and never accepted; neither
 * is `occurredAt` (the server's clock is the only one trusted) or `company`.
 */
export const recordActivitySchema = z.discriminatedUnion('eventType', [plainEvent, formEvent], {
  error: (issue) =>
    issue.code === 'invalid_union' && issue.note === 'No matching discriminator'
      ? `must be one of: ${CLIENT_EVENT_TYPES.join(', ')}`
      : undefined,
});

export const identifySchema = z.strictObject({ visitorId: uuid, domain });

const date = z.coerce.date();

export const listActivitiesQuery = z
  .strictObject({
    companyId: objectId.optional(),
    eventType: z.enum(EVENT_TYPE_VALUES).optional(),
    from: date.optional(),
    to: date.optional(),
    ...pageParams,
  })
  .refine((q) => !q.from || !q.to || q.from <= q.to, {
    path: ['to'],
    message: 'must be on or after from',
  });
