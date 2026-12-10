import { useMutation, useQueries, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  ApproveRequestRequest,
  ApproveRequestResponse,
  DeclineRequestRequest,
  RequestDto,
  RequestImpact,
} from '@contract';
import { api } from '../../lib/api';
import { PENDING_REQUESTS_KEY } from '../../lib/pendingCount';
import { rosterKey } from '../roster/rosterQueries';

export const PENDING_KEY = PENDING_REQUESTS_KEY;

/** Owner only: the requests API is closed to admins, so callers pass `enabled: false` for them. */
export const usePendingRequests = (enabled = true) =>
  useQuery({
    queryKey: PENDING_KEY,
    enabled,
    queryFn: () => api<{ requests: RequestDto[] }>('/requests?status=pending'),
  });

/** Decided requests (approved, declined, cancelled) for the History tab; fetched only when shown. */
export function useHistory(enabled: boolean) {
  const results = useQueries({
    queries: (['approved', 'declined', 'cancelled'] as const).map((status) => ({
      queryKey: ['requests', 'history', status],
      queryFn: () => api<{ requests: RequestDto[] }>(`/requests?status=${status}`),
      enabled,
    })),
  });
  return {
    isPending: results.some((r) => r.isPending),
    isError: results.some((r) => r.isError),
    requests: results
      .flatMap((r) => r.data?.requests ?? [])
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
  };
}

/** The impact of approving, recomputed by the server against the current roster. */
export const useImpact = (id: string, swapWithId: string | null, enabled: boolean) =>
  useQuery({
    queryKey: ['requests', 'preview', id, swapWithId],
    queryFn: () =>
      api<RequestImpact>(`/requests/${id}/preview${swapWithId ? `?swapWithId=${swapWithId}` : ''}`),
    enabled,
    gcTime: 0,
  });

export function useApprove() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: ApproveRequestRequest }) =>
      api<ApproveRequestResponse>(`/requests/${id}/approve`, { method: 'POST', body }),
    onSuccess: ({ week }) => {
      queryClient.setQueryData(rosterKey(week.weekStart), week);
      void queryClient.invalidateQueries({ queryKey: ['requests'] });
    },
  });
}

export function useDecline() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: DeclineRequestRequest }) =>
      api<{ request: RequestDto }>(`/requests/${id}/decline`, { method: 'POST', body }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['requests'] }),
  });
}
