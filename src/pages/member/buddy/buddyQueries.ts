import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  BuddyMe,
  BuddyMatch,
  BuddyProfile,
  BuddyProfileInput,
  CreateInviteResponse,
  InvitesResponse,
  TopMatchResponse,
} from '@contract';
import { api, ApiError } from '../../../lib/api';

export const ME_KEY = ['buddy', 'me'] as const;
export const TOP_KEY = ['buddy', 'topMatch'] as const;
export const INVITES_KEY = ['buddy', 'invites'] as const;
export const MATCHES_KEY = ['buddy', 'matches'] as const;

/** Error codes the screens map to a state instead of a toast. */
export const errorCode = (err: unknown): string | undefined =>
  err instanceof ApiError ? err.code : undefined;

export const useBuddyMe = (enabled = true) =>
  useQuery({ queryKey: ME_KEY, queryFn: () => api<BuddyMe>('/buddy/me'), enabled });

export const useTopMatch = () =>
  useQuery({
    queryKey: TOP_KEY,
    queryFn: () => api<TopMatchResponse>('/buddy/top-match'),
    retry: false,
  });

export const useInvites = (enabled = true) =>
  useQuery({
    queryKey: INVITES_KEY,
    queryFn: () => api<InvitesResponse>('/buddy/invites'),
    enabled,
    retry: false,
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
  });

export const useMatches = (enabled = true) =>
  useQuery({
    queryKey: MATCHES_KEY,
    queryFn: () => api<{ matches: BuddyMatch[] }>('/buddy/matches'),
    enabled,
    retry: false,
  });

/** Received invites waiting: feeds the Partners tab badge. Only runs for members who have a profile. */
export function useInviteCount(isMember: boolean): number {
  const me = useBuddyMe(isMember);
  const active = isMember && !!me.data?.profile && me.data.eligibility.ok;
  const invites = useInvites(active);
  return active ? (invites.data?.received.length ?? 0) : 0;
}

function useInvalidate() {
  const qc = useQueryClient();
  return (...keys: (readonly string[])[]) =>
    Promise.all(keys.map((queryKey) => qc.invalidateQueries({ queryKey })));
}

export function useSaveProfile() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (body: BuddyProfileInput) =>
      api<{ profile: BuddyProfile }>('/buddy/profile', { method: 'PUT', body }),
    onSuccess: () => invalidate(ME_KEY, TOP_KEY),
  });
}

export function useOptOut() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api<null>('/buddy/profile', { method: 'DELETE' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['buddy'] }),
  });
}

export function useSkip() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (memberId: string) => api('/buddy/skip', { method: 'POST', body: { memberId } }),
    onSuccess: () => invalidate(TOP_KEY),
  });
}

export function useSendInvite() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (memberId: string) =>
      api<CreateInviteResponse>('/buddy/invites', { method: 'POST', body: { memberId } }),
    onSettled: () => invalidate(TOP_KEY, INVITES_KEY, MATCHES_KEY, ['notifications']),
  });
}

export function useRespondInvite(action: 'accept' | 'decline' | 'cancel') {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (id: string) => api(`/buddy/invites/${id}/${action}`, { method: 'POST' }),
    onSettled: () => invalidate(TOP_KEY, INVITES_KEY, MATCHES_KEY, ['notifications']),
  });
}

export function useMarkSeen() {
  const invalidate = useInvalidate();
  return useMutation({
    mutationFn: (id: string) => api(`/buddy/matches/${id}/seen`, { method: 'POST' }),
    onSuccess: () => invalidate(MATCHES_KEY),
  });
}
