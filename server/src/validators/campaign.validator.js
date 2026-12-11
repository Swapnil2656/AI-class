import { z } from 'zod';
import { CAMPAIGN_STATUSES, COMPANY_SIZES, MAX_INTENT_SCORE } from '../utils/constants.js';
import { objectId, pageParams } from './common.validator.js';

const NOTHING_TO_UPDATE = { message: 'provide at least one field to update' };

/** A list of distinct, trimmed values; duplicates are dropped rather than rejected. */
const valueList = (item) =>
  z
    .array(item)
    .max(20, 'must have at most 20 values')
    .transform((values) => [...new Set(values)]);

const criterion = z.string().trim().min(1, 'must not be empty').max(100);

// Campaign dates are calendar days ("2026-12-31"); the end date counts as a whole day.
const day = z.iso.date('must be a date (YYYY-MM-DD)').transform((value) => new Date(value));

const campaignFields = {
  name: z
    .string()
    .trim()
    .min(2, 'must be at least 2 characters')
    .max(150, 'must be at most 150 characters'),
  description: z.string().trim().max(2000, 'must be at most 2000 characters'),
  targetIndustries: valueList(criterion),
  targetLocations: valueList(criterion),
  targetSizes: valueList(z.enum(COMPANY_SIZES)),
  minIntentScore: z
    .number()
    .int('must be a whole number')
    .min(0, 'must not be negative')
    .max(MAX_INTENT_SCORE, `must be at most ${MAX_INTENT_SCORE}`),
  startDate: day,
  endDate: day,
  status: z.enum(CAMPAIGN_STATUSES),
  // Q-05: the number of converted leads the campaign aims for; null = no target.
  targetConversions: z
    .number()
    .int('must be a whole number')
    .min(1, 'must be at least 1')
    .max(100_000)
    .nullable(),
};

const datesInOrder = (body) => !body.startDate || !body.endDate || body.endDate >= body.startDate;
const DATES_IN_ORDER = { message: 'must not be before startDate', path: ['endDate'] };

export const createCampaignSchema = z
  .strictObject({
    ...Object.fromEntries(
      Object.entries(campaignFields).map(([key, schema]) => [key, schema.optional()]),
    ),
    name: campaignFields.name,
    startDate: campaignFields.startDate,
    endDate: campaignFields.endDate,
  })
  .refine(datesInOrder, DATES_IN_ORDER);

// The order of a changed date against the stored one is checked by the model on save.
export const updateCampaignSchema = z
  .strictObject(
    Object.fromEntries(
      Object.entries(campaignFields).map(([key, schema]) => [key, schema.optional()]),
    ),
  )
  .refine((body) => Object.keys(body).length > 0, NOTHING_TO_UPDATE)
  .refine(datesInOrder, DATES_IN_ORDER);

export const listCampaignsQuery = z.strictObject({
  status: z.enum(CAMPAIGN_STATUSES).optional(),
  ...pageParams,
});

export const pageQuery = z.strictObject(pageParams);

export const addAccountsSchema = z.strictObject({
  companyIds: z
    .array(objectId)
    .min(1, 'must contain at least one company')
    .max(100, 'must contain at most 100 companies')
    .transform((ids) => [...new Set(ids.map((id) => id.toLowerCase()))]),
});

export const accountParams = z.strictObject({ id: objectId, companyId: objectId });
