import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../../hooks/useAuth.js';
import * as usersApi from './users.api.js';

const usersKey = ['users'];

export function useUsers(params, options = {}) {
  return useQuery({
    queryKey: [...usersKey, params],
    queryFn: () => usersApi.listUsers(params),
    placeholderData: keepPreviousData,
    ...options,
  });
}

function useUsersMutation(mutationFn) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: usersKey }),
  });
}

export const useCreateUser = () => useUsersMutation(usersApi.createUser);
export const useUpdateUser = () =>
  useUsersMutation(({ id, ...body }) => usersApi.updateUser(id, body));
export const useDeactivateUser = () => useUsersMutation(usersApi.deactivateUser);

export function useUpdateProfile() {
  const { updateUser } = useAuth();
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: usersApi.updateMyProfile,
    onSuccess: (user) => {
      updateUser(user);
      queryClient.invalidateQueries({ queryKey: usersKey });
    },
  });
}
