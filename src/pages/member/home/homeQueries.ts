import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { FeedPage, MemberDashboard, MemberPreferences } from '@contract';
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

const PREFS_KEY = ['members', 'preferences'] as const;

/** The member's own ranking switch. Changing it refreshes Home. */
export function useRankingPreference(enabled: boolean) {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: PREFS_KEY,
    queryFn: () => api<MemberPreferences>('/members/me/preferences'),
    enabled,
  });
  const save = useMutation({
    mutationFn: (rankingOptOut: boolean) =>
      api<MemberPreferences>('/members/me/preferences', {
        method: 'PATCH',
        body: { rankingOptOut },
      }),
    onSuccess: (data) => {
      queryClient.setQueryData(PREFS_KEY, data);
      void queryClient.invalidateQueries({ queryKey: DASHBOARD_KEY });
    },
  });
  return { query, save };
}
