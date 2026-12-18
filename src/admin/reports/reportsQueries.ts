// Imports only `api` and the contract.
import { useQuery } from '@tanstack/react-query';
import type { FinanceReport } from '@contract';
import { api } from '../../lib/api';
import { FINANCE_KEY } from '../finance/financeQueries';

/**
 * The owner's month-by-month finance report. Past months can change after a late void or a payment
 * dated back, so it is never served from the cache without asking again (`staleTime` 0, refetch on
 * every mount), and any payment, membership or expense change under FINANCE_KEY refreshes it.
 */
export const useFinanceReport = (from: string, to: string, enabled = true) =>
  useQuery({
    enabled,
    queryKey: [...FINANCE_KEY, 'report', from, to],
    queryFn: () => api<FinanceReport>(`/admin/analytics/finance?from=${from}&to=${to}`),
    staleTime: 0,
    gcTime: 60_000,
    refetchOnMount: 'always',
    retry: false,
  });
