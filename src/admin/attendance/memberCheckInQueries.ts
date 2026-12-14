import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { DeskQr, StaffCheckIn, StaffCheckIns } from '@contract';
import { api } from '../../lib/api';
import { todayIst } from '../../lib/dates';

/** Today's list refreshes every minute; other days are static. */
export const useMemberCheckIns = (date: string) =>
  useQuery({
    queryKey: ['check-ins', 'staff', date],
    queryFn: () => api<StaffCheckIns>(`/check-ins?date=${date}`),
    refetchInterval: date === todayIst() ? 60_000 : false,
  });

export function useVoidCheckIn() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) =>
      api<{ checkIn: StaffCheckIn }>(`/check-ins/${id}/void`, { method: 'POST', body: { reason } }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['check-ins', 'staff'] }),
  });
}

/** The kiosk code: refetched before it expires, also in a background tab. */
export const useDeskQr = () =>
  useQuery({
    queryKey: ['check-ins', 'desk-qr'],
    queryFn: () => api<DeskQr>('/check-ins/display-qr'),
    refetchInterval: (q) => (q.state.data?.refreshAfterSeconds ?? 20) * 1000,
    refetchIntervalInBackground: true,
    gcTime: 0,
  });
