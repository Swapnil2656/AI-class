import { useCallback } from 'react';
import { useNavigate } from 'react-router';
import { notificationLink } from '../../constants/notifications.js';
import { useToast } from '../../hooks/useToast.js';
import { useMarkRead } from './notifications.hooks.js';

/** Opening a notification marks it read and goes to the record it is about. */
export function useOpenNotification() {
  const navigate = useNavigate();
  const { mutate: markRead } = useMarkRead();
  const toast = useToast();
  return useCallback(
    (notification) => {
      if (!notification.read) {
        markRead(notification._id, {
          onError: (error) => toast.error(`Could not mark it as read: ${error.message}`),
        });
      }
      const link = notificationLink(notification);
      if (link) navigate(link);
    },
    [markRead, navigate, toast],
  );
}
