import { useQuery } from '@tanstack/react-query';
import { dashboardKey } from '../../lib/queryClient.js';
import * as analyticsApi from './analytics.api.js';

// Every successful mutation marks this stale (lib/queryClient.js), and so does every live
// notification (SocketContext), so the dashboard follows changes to the records behind it.

export function useDashboard() {
  return useQuery({
    queryKey: dashboardKey,
    queryFn: analyticsApi.getDashboard,
    refetchOnWindowFocus: true,
  });
}
