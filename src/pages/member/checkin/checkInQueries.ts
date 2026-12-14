import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { CheckInResult, MyCheckIns } from '@contract';
import { api } from '../../../lib/api';
import { DASHBOARD_KEY } from '../home/homeQueries';

export const MY_CHECK_INS_KEY = ['check-ins', 'me'] as const;

/** The last 12 weeks (84 days) of own check-ins and the streak: the Profile heatmap and badge. */
export const useMyCheckIns = () =>
  useQuery({
    queryKey: MY_CHECK_INS_KEY,
    queryFn: () => api<MyCheckIns>('/check-ins/me?days=84'),
  });

/** Never queued offline (same rule as trainer scans). */
export function useCheckIn() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (qr: string) => api<CheckInResult>('/check-ins', { method: 'POST', body: { qr } }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: DASHBOARD_KEY });
      void queryClient.invalidateQueries({ queryKey: MY_CHECK_INS_KEY });
    },
  });
}
