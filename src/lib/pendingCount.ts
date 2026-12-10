import { useQuery } from '@tanstack/react-query';
import type { RequestDto } from '@contract';
import { api } from './api';

/** Same cache entry as the owner's Requests screen, so approving or declining updates the badge. */
export const PENDING_REQUESTS_KEY = ['requests', 'pending'] as const;

/** Number of pending swap and day-off requests. Only the owner may call this API. */
export function usePendingCount(enabled: boolean): number {
  const query = useQuery({
    queryKey: PENDING_REQUESTS_KEY,
    queryFn: () => api<{ requests: RequestDto[] }>('/requests?status=pending'),
    enabled,
    refetchInterval: 60_000,
    select: (d) => d.requests.length,
  });
  return enabled ? (query.data ?? 0) : 0;
}
