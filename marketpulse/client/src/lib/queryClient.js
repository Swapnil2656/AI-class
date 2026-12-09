import { QueryClient } from '@tanstack/react-query';

const isClientError = (error) => error?.status >= 400 && error?.status < 500;

/** TanStack Query defaults (ADR-04): short cache, one retry for network/server errors only. */
export function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        refetchOnWindowFocus: false,
        retry: (failureCount, error) => !isClientError(error) && failureCount < 1,
      },
      mutations: { retry: false },
    },
  });
}
