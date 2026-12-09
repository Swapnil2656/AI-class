import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as companiesApi from './companies.api.js';

// Every companies query starts with this key, so one invalidation refreshes lists, details and filters.
const companiesKey = ['companies'];

export function useCompanies(params, options = {}) {
  return useQuery({
    queryKey: [...companiesKey, 'list', params],
    queryFn: () => companiesApi.listCompanies(params),
    placeholderData: keepPreviousData,
    ...options,
  });
}

export function useCompanyFilters() {
  return useQuery({
    queryKey: [...companiesKey, 'filters'],
    queryFn: companiesApi.getCompanyFilters,
    staleTime: 5 * 60_000,
  });
}

export function useCompany(id) {
  return useQuery({
    queryKey: [...companiesKey, 'detail', id],
    queryFn: () => companiesApi.getCompany(id),
    enabled: Boolean(id),
  });
}

function useCompaniesMutation(mutationFn) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: companiesKey }),
  });
}

export const useCreateCompany = () => useCompaniesMutation(companiesApi.createCompany);
export const useUpdateCompany = () =>
  useCompaniesMutation(({ id, ...body }) => companiesApi.updateCompany(id, body));

/**
 * The archived company's own detail query is marked stale but not refetched: it would now 404,
 * and the details page navigates away after archiving.
 */
export function useArchiveCompany() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: companiesApi.archiveCompany,
    onSuccess: (_data, id) => {
      const detailKey = [...companiesKey, 'detail', id];
      queryClient.invalidateQueries({ queryKey: detailKey, refetchType: 'none' });
      return queryClient.invalidateQueries({
        queryKey: companiesKey,
        predicate: (query) => !matchesKey(query.queryKey, detailKey),
      });
    },
  });
}

const matchesKey = (key, prefix) => prefix.every((part, i) => key[i] === part);
