import { useQuery } from '@tanstack/react-query';
import { api } from './api';

export const UNREAD_KEY = ['notifications', 'unread'] as const;

/** Unread notification count: polled every 60 s and refetched when the app regains focus. */
export function useUnreadCount(enabled = true): number {
  const query = useQuery({
    queryKey: UNREAD_KEY,
    queryFn: () => api<{ unreadCount: number }>('/notifications/unread-count'),
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
    select: (d) => d.unreadCount,
    enabled,
  });
  return query.data ?? 0;
}
