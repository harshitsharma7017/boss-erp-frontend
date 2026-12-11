import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { AdminReport, ReviewReport } from '@contract';
import { api } from '../../lib/api';

export type ReportTab = 'open' | 'actioned' | 'dismissed';
export type ReportTypeFilter = 'all' | 'member' | 'content';
export const REPORTS_KEY = ['admin', 'reports'] as const;
export const OPEN_COUNT_KEY = ['admin', 'reports', 'open-count'] as const;

export const useReports = (status: ReportTab, type: ReportTypeFilter = 'all') =>
  useInfiniteQuery({
    queryKey: [...REPORTS_KEY, status, type],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam }) =>
      api<{ reports: AdminReport[]; nextCursor: string | null }>(
        `/admin/reports?status=${status}&type=${type}${pageParam ? `&cursor=${pageParam}` : ''}`,
      ),
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    retry: false,
  });

/** Open report count for the nav badge; only for staff. */
export const useOpenReportCount = (enabled: boolean) =>
  useQuery({
    queryKey: OPEN_COUNT_KEY,
    queryFn: () => api<{ count: number }>('/admin/reports/open-count'),
    enabled,
    refetchInterval: 60_000,
    select: (d) => d.count,
  });

export function useReviewReport(action: 'dismiss' | 'action') {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...body }: ReviewReport & { id: string }) =>
      api<{ report: AdminReport }>(`/admin/reports/${id}/${action}`, { method: 'POST', body }),
    onSettled: () => qc.invalidateQueries({ queryKey: REPORTS_KEY }),
  });
}

export function useUnrestrict() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (memberId: string) =>
      api<null>(`/admin/buddy/${memberId}/unrestrict`, { method: 'POST' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['users'] }),
  });
}
