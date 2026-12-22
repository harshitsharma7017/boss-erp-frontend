import { useQuery } from '@tanstack/react-query';
import type { Kpis } from '@contract';
import { api } from '../../lib/api';

export const KPIS_KEY = ['kpis'] as const;

/** Owner: this month's seven KPI tiles (actuals from the server, against the targets). */
export const useKpis = () =>
  useQuery({
    queryKey: KPIS_KEY,
    queryFn: () => api<Kpis>('/admin/analytics/kpis'),
    retry: false,
  });
