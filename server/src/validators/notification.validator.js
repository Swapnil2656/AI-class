import { z } from 'zod';
import { pageParams } from './common.validator.js';

export const listNotificationsQuery = z.object({
  // "true" lists unread notifications only.
  unread: z
    .enum(['true', 'false'])
    .transform((value) => value === 'true')
    .optional(),
  ...pageParams,
});
