import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  ApproveRequestRequest,
  ApproveRequestResponse,
  DeclineRequestRequest,
  RequestDto,
  RequestImpact,
} from '@contract';
import { api } from '../../lib/api';
import { rosterKey } from '../roster/rosterQueries';

export const PENDING_KEY = ['requests', 'pending'] as const;

export const usePendingRequests = (enabled = true) =>
  useQuery({
    queryKey: PENDING_KEY,
    queryFn: () => api<{ requests: RequestDto[] }>('/requests?status=pending'),
    enabled,
  });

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

/** Decided requests (approved or declined), newest decision first. Only fetched when `enabled`. */
export function useDecidedRequests(enabled: boolean) {
  const approved = useQuery({
    queryKey: ['requests', 'approved'],
    queryFn: () => api<{ requests: RequestDto[] }>('/requests?status=approved'),
    enabled,
  });
  const declined = useQuery({
    queryKey: ['requests', 'declined'],
    queryFn: () => api<{ requests: RequestDto[] }>('/requests?status=declined'),
    enabled,
  });
  const requests = [...(approved.data?.requests ?? []), ...(declined.data?.requests ?? [])].sort(
    (a, b) => (b.decidedAt ?? '').localeCompare(a.decidedAt ?? ''),
  );
  return {
    requests,
    isPending: enabled && (approved.isPending || declined.isPending),
    isError: approved.isError || declined.isError,
    refetch: () => Promise.all([approved.refetch(), declined.refetch()]),
  };
}
