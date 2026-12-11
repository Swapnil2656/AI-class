import { z } from 'zod';
import { CAMPAIGN_STATUSES } from '../../constants/campaigns.js';

// Form inputs are strings; toCampaignBody converts them. The server re-validates everything.
const wholeNumber = /^\d+$/;

export const campaignSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, 'Name is required')
      .min(2, 'Name must be at least 2 characters')
      .max(150, 'Name must be at most 150 characters'),
    description: z.string().trim().max(2000, 'Description must be at most 2000 characters'),
    targetIndustries: z.array(z.string()),
    targetLocations: z.array(z.string()),
    targetSizes: z.array(z.string()),
    minIntentScore: z
      .string()
      .trim()
      .regex(wholeNumber, 'Enter a whole number from 0 to 100')
      .refine((value) => Number(value) <= 100, 'Enter a whole number from 0 to 100'),
    startDate: z.string().min(1, 'Start date is required'),
    endDate: z.string().min(1, 'End date is required'),
    status: z.enum(CAMPAIGN_STATUSES, 'Choose a status'),
    targetConversions: z
      .string()
      .trim()
      .refine(
        (value) => value === '' || (wholeNumber.test(value) && Number(value) >= 1),
        'Enter a whole number of at least 1, or leave it empty',
      ),
  })
  .refine((values) => !values.startDate || !values.endDate || values.endDate >= values.startDate, {
    message: 'End date must not be before the start date',
    path: ['endDate'],
  });

export const toCampaignBody = ({ minIntentScore, targetConversions, ...values }) => ({
  ...values,
  minIntentScore: Number(minIntentScore),
  targetConversions: targetConversions === '' ? null : Number(targetConversions),
});

/** "2026-12-01T00:00:00.000Z" → "2026-12-01" for date inputs (campaign dates are UTC days). */
export const toDateInput = (value) => (value ? String(value).slice(0, 10) : '');
