import { useCallback } from 'react';
import { useNavigate } from 'react-router';
import { notificationLink } from '../../constants/notifications.js';
import { useMarkRead } from './notifications.hooks.js';

/** Opening a notification marks it read and goes to the record it is about. */
export function useOpenNotification() {
  const navigate = useNavigate();
  const { mutate: markRead } = useMarkRead();
  return useCallback(
    (notification) => {
      if (!notification.read) markRead(notification._id);
      const link = notificationLink(notification);
      if (link) navigate(link);
    },
    [markRead, navigate],
  );
}
