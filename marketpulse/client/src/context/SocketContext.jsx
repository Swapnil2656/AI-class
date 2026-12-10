import { useEffect, useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { io } from 'socket.io-client';
import { ENTITY_QUERY_KEYS } from '../constants/notifications.js';
import { notificationsKey } from '../features/notifications/notifications.hooks.js';
import { useAuth } from '../hooks/useAuth.js';
import { useToast } from '../hooks/useToast.js';
import { dashboardKey } from '../lib/queryClient.js';
import { tokenStorage } from '../lib/tokenStorage.js';
import { SocketContext } from './contexts.js';

const NOTIFICATION_EVENT = 'notification:new';
const SOCKET_URL = import.meta.env.VITE_SOCKET_URL ?? 'http://localhost:5000';

/**
 * One Socket.IO connection while someone is logged in (architecture §3.7, §5.5). A new
 * notification shows a toast and refreshes the bell, the Notifications page and the data the
 * notification is about. Disconnects on logout.
 */
export function SocketProvider({ children }) {
  const { user } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();
  const [connected, setConnected] = useState(false);
  const userId = user?._id;

  useEffect(() => {
    const token = tokenStorage.get();
    if (!userId || !token) return undefined;

    const socket = io(SOCKET_URL, { auth: { token } });
    socket.on('connect', () => setConnected(true));
    socket.on('disconnect', () => setConnected(false));
    socket.on(NOTIFICATION_EVENT, (notification) => {
      toast.info(
        notification.message
          ? `${notification.title}: ${notification.message}`
          : notification.title,
      );
      queryClient.invalidateQueries({ queryKey: notificationsKey });
      const related = ENTITY_QUERY_KEYS[notification.entityType];
      if (related) queryClient.invalidateQueries({ queryKey: related });
      // Lead, intent and campaign events change dashboard numbers too.
      queryClient.invalidateQueries({ queryKey: dashboardKey });
    });

    return () => {
      socket.disconnect();
      setConnected(false);
    };
  }, [userId, toast, queryClient]);

  const value = useMemo(() => ({ connected }), [connected]);
  return <SocketContext value={value}>{children}</SocketContext>;
}
