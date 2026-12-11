import { useInfiniteQuery } from '@tanstack/react-query';
import { listActivities } from './activities.api.js';

export const TIMELINE_PAGE_SIZE = 20;

/** A company's activity timeline, newest first, one page at a time ("Load more"). */
export function useCompanyActivities(companyId, eventType) {
  return useInfiniteQuery({
    queryKey: ['activities', 'company', companyId, eventType ?? 'all'],
    queryFn: ({ pageParam }) =>
      listActivities({
        companyId,
        eventType: eventType || undefined,
        page: pageParam,
        limit: TIMELINE_PAGE_SIZE,
      }),
    initialPageParam: 1,
    getNextPageParam: ({ meta }) => (meta.page < meta.totalPages ? meta.page + 1 : undefined),
    enabled: Boolean(companyId),
  });
}
