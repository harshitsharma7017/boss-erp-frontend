import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { CreateRequestRequest, RequestDto } from '@contract';
import { api } from '../../../lib/api';

export const MINE_KEY = ['requests', 'mine'] as const;

export const useMyRequests = () =>
  useQuery({
    queryKey: MINE_KEY,
    queryFn: () => api<{ requests: RequestDto[] }>('/requests/mine'),
  });

export const usePartners = () =>
  useQuery({
    queryKey: ['requests', 'partners'],
    queryFn: () => api<{ trainers: { id: string; firstName: string }[] }>('/requests/partners'),
  });

export function useCreateRequest() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: CreateRequestRequest) =>
      api<{ request: RequestDto }>('/requests', { method: 'POST', body }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: MINE_KEY }),
  });
}

export function useCancelRequest() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) =>
      api<{ request: RequestDto }>(`/requests/${id}/cancel`, { method: 'POST' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: MINE_KEY }),
  });
}
