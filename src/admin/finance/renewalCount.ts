// Imports only `api` and the contract: the shell chunk loads this for the nav badge.
import { useQuery } from '@tanstack/react-query';
import type { RenewalCount } from '@contract';
import { api } from '../../lib/api';

/** Under the finance key, so any membership or payment change refreshes the renewals too. */
export const RENEWALS_KEY = ['admin', 'finance', 'renewals'] as const;
const COUNT_KEY = [...RENEWALS_KEY, 'count'] as const;

const fetchCount = () => api<RenewalCount>('/admin/renewals/count');

/** Due and overdue counts for owner and admin (the Renewals tabs). */
export const useRenewalCounts = (enabled: boolean) =>
  useQuery({
    queryKey: COUNT_KEY,
    queryFn: fetchCount,
    enabled,
    refetchInterval: 60_000,
    retry: false,
  });

/** The nav badge: due plus overdue (lapsed members are not counted). */
export const useRenewalCount = (enabled: boolean) =>
  useQuery({
    queryKey: COUNT_KEY,
    queryFn: fetchCount,
    enabled,
    refetchInterval: 60_000,
    retry: false,
    select: (d) => d.due + d.overdue,
  });
