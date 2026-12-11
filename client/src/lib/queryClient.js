import { MutationCache, QueryClient } from '@tanstack/react-query';

const isClientError = (error) => error?.status >= 400 && error?.status < 500;

// The dashboard sums up every module, so any successful change marks it stale (DASH-08).
export const dashboardKey = ['dashboard'];

/** TanStack Query defaults (ADR-04): short cache, one retry for network/server errors only. */
export function createQueryClient() {
  const queryClient = new QueryClient({
    mutationCache: new MutationCache({
      onSuccess: () => queryClient.invalidateQueries({ queryKey: dashboardKey }),
    }),
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        refetchOnWindowFocus: false,
        retry: (failureCount, error) => !isClientError(error) && failureCount < 1,
      },
      mutations: { retry: false },
    },
  });
  return queryClient;
}
