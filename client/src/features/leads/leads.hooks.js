import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as leadsApi from './leads.api.js';

const leadsKey = ['leads'];
const detailKey = (id) => [...leadsKey, 'detail', id];

export function useLeads(params, options = {}) {
  return useQuery({
    queryKey: [...leadsKey, 'list', params],
    queryFn: () => leadsApi.listLeads(params),
    placeholderData: keepPreviousData,
    ...options,
  });
}

export function useLead(id) {
  return useQuery({
    queryKey: detailKey(id),
    queryFn: () => leadsApi.getLead(id),
    enabled: Boolean(id),
  });
}

/** Writes the returned lead straight into its detail cache, then refreshes the lists. */
function useLeadMutation(mutationFn) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: (lead) => {
      if (lead?._id) queryClient.setQueryData(detailKey(lead._id), lead);
      return queryClient.invalidateQueries({ queryKey: [...leadsKey, 'list'] });
    },
  });
}

export const useCreateLead = () => useLeadMutation(leadsApi.createLead);
export const useUpdateLead = () =>
  useLeadMutation(({ id, ...body }) => leadsApi.updateLead(id, body));
export const useAddLeadNote = () =>
  useLeadMutation(({ id, text }) => leadsApi.addLeadNote(id, text));

/** The deleted lead's detail is dropped without a refetch (it would 404). */
export function useDeleteLead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: leadsApi.deleteLead,
    onSuccess: (_data, id) => {
      queryClient.removeQueries({ queryKey: detailKey(id), type: 'inactive' });
      return queryClient.invalidateQueries({ queryKey: [...leadsKey, 'list'] });
    },
  });
}
