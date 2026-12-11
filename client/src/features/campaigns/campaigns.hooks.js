import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as campaignsApi from './campaigns.api.js';

// Every campaigns query starts with this key, so one invalidation refreshes lists, details
// (with analytics), the audience preview and the accounts.
const campaignsKey = ['campaigns'];

export function useCampaigns(params) {
  return useQuery({
    queryKey: [...campaignsKey, 'list', params],
    queryFn: () => campaignsApi.listCampaigns(params),
    placeholderData: keepPreviousData,
  });
}

export function useCampaign(id) {
  return useQuery({
    queryKey: [...campaignsKey, 'detail', id],
    queryFn: () => campaignsApi.getCampaign(id),
    enabled: Boolean(id),
  });
}

export function useMatchingCompanies(id, params, { enabled = true } = {}) {
  return useQuery({
    queryKey: [...campaignsKey, 'matching', id, params],
    queryFn: () => campaignsApi.listMatchingCompanies(id, params),
    placeholderData: keepPreviousData,
    enabled: Boolean(id) && enabled,
  });
}

export function useCampaignAccounts(id, params) {
  return useQuery({
    queryKey: [...campaignsKey, 'accounts', id, params],
    queryFn: () => campaignsApi.listAccounts(id, params),
    placeholderData: keepPreviousData,
    enabled: Boolean(id),
  });
}

function useCampaignsMutation(mutationFn) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: campaignsKey }),
  });
}

export const useCreateCampaign = () =>
  useCampaignsMutation((body) => campaignsApi.createCampaign(body));
export const useUpdateCampaign = () =>
  useCampaignsMutation(({ id, ...body }) => campaignsApi.updateCampaign(id, body));
export const useAddAccounts = () =>
  useCampaignsMutation(({ id, companyIds }) => campaignsApi.addAccounts(id, companyIds));
export const useRemoveAccount = () =>
  useCampaignsMutation(({ id, companyId }) => campaignsApi.removeAccount(id, companyId));

/**
 * The archived campaign's own detail query is marked stale but not refetched: it would now 404,
 * and the details page navigates away after archiving.
 */
export function useArchiveCampaign() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id) => campaignsApi.archiveCampaign(id),
    onSuccess: (_data, id) => {
      const detailKey = [...campaignsKey, 'detail', id];
      queryClient.invalidateQueries({ queryKey: detailKey, refetchType: 'none' });
      return queryClient.invalidateQueries({
        queryKey: campaignsKey,
        predicate: (query) => !detailKey.every((part, i) => query.queryKey[i] === part),
      });
    },
  });
}
