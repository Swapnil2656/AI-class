import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as contactsApi from './contacts.api.js';

const contactsKey = ['contacts'];

export function useContacts(params, options = {}) {
  return useQuery({
    queryKey: [...contactsKey, 'list', params],
    queryFn: () => contactsApi.listContacts(params),
    placeholderData: keepPreviousData,
    ...options,
  });
}

function useContactsMutation(mutationFn, alsoInvalidate = []) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () =>
      Promise.all(
        [contactsKey, ...alsoInvalidate].map((queryKey) =>
          queryClient.invalidateQueries({ queryKey }),
        ),
      ),
  });
}

export const useCreateContact = () => useContactsMutation(contactsApi.createContact);
export const useUpdateContact = () =>
  useContactsMutation(({ id, ...body }) => contactsApi.updateContact(id, body), [['leads']]);
// Deleting a contact unlinks it from its leads on the server, so lead views refresh too.
export const useDeleteContact = () => useContactsMutation(contactsApi.deleteContact, [['leads']]);
