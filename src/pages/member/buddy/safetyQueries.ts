import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { BlockList, CreateReport, CreateReportResponse } from '@contract';
import { api } from '../../../lib/api';

export const BLOCKS_KEY = ['buddy', 'blocks'] as const;

export const useBlocks = () =>
  useQuery({ queryKey: BLOCKS_KEY, queryFn: () => api<BlockList>('/blocks'), retry: false });

/** Everything a block or report can change: the match screens, sessions and notifications. */
function useRefreshAfterSafety() {
  const qc = useQueryClient();
  return () =>
    Promise.all([
      qc.invalidateQueries({ queryKey: ['buddy'] }),
      qc.invalidateQueries({ queryKey: ['notifications'] }),
    ]);
}

export function useBlock() {
  const refresh = useRefreshAfterSafety();
  return useMutation({
    mutationFn: (userId: string) => api('/blocks', { method: 'POST', body: { userId } }),
    onSuccess: () => refresh(),
  });
}

export function useUnblock() {
  const refresh = useRefreshAfterSafety();
  return useMutation({
    mutationFn: (userId: string) => api<null>(`/blocks/${userId}`, { method: 'DELETE' }),
    onSuccess: () => refresh(),
  });
}

export function useReport() {
  const refresh = useRefreshAfterSafety();
  return useMutation({
    mutationFn: (body: CreateReport) =>
      api<CreateReportResponse>('/reports', { method: 'POST', body }),
    onSuccess: () => refresh(),
  });
}
