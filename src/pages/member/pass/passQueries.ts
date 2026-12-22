import { useQuery } from '@tanstack/react-query';
import type { MemberPass } from '@contract';
import { api } from '../../../lib/api';

/**
 * The member's rotating entry pass: refetched before it expires (also in a background tab) and never kept
 * in the cache once the page closes. 404 `pass_disabled` when the owner has switched passes off.
 */
export const useMyPass = () =>
  useQuery({
    queryKey: ['pass'],
    queryFn: () => api<MemberPass>('/members/me/pass'),
    refetchInterval: (q) => (q.state.data?.refreshAfterSeconds ?? 20) * 1000,
    refetchIntervalInBackground: true,
    gcTime: 0,
    retry: false,
  });
