import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as notificationsApi from './notifications.api.js';

// SocketContext invalidates this key when a notification arrives, so the bell and the
// Notifications page refresh together.
export const notificationsKey = ['notifications'];

export function useNotifications(params) {
  return useQuery({
    queryKey: [...notificationsKey, params],
    queryFn: () => notificationsApi.listNotifications(params),
    placeholderData: keepPreviousData,
  });
}

function useNotificationsMutation(mutationFn) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: notificationsKey }),
  });
}

export const useMarkRead = () => useNotificationsMutation((id) => notificationsApi.markRead(id));
export const useMarkAllRead = () => useNotificationsMutation(() => notificationsApi.markAllRead());
