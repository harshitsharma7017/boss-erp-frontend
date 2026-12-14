import { useQuery } from '@tanstack/react-query';
import type { FeedPage, MemberDashboard } from '@contract';
import { api } from '../../../lib/api';

export const DASHBOARD_KEY = ['dashboard'] as const;

/** Home above the fold, one call. Invalidated by check-in and the ranking switch. */
export const useDashboard = () =>
  useQuery({
    queryKey: DASHBOARD_KEY,
    queryFn: () => api<MemberDashboard>('/members/me/dashboard'),
    staleTime: 60_000,
  });

/** Three newest posts for the Home preview; fetched only once the card scrolls near view. */
export const useFeedPreview = (enabled: boolean) =>
  useQuery({
    queryKey: ['feed', 'preview'],
    queryFn: () => api<FeedPage>('/feed?limit=3'),
    enabled,
    staleTime: 60_000,
    retry: false,
  });
