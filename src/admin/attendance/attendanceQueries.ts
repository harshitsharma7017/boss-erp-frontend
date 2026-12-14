import { useQuery } from '@tanstack/react-query';
import type { AttendanceBoard, GymQr } from '@contract';
import { api } from '../../lib/api';
import { todayIst } from '../../lib/dates';

/** Today's board refreshes every minute; other days are static. */
export const useBoard = (date: string, enabled = true) =>
  useQuery({
    enabled,
    queryKey: ['attendance', 'board', date],
    queryFn: () => api<AttendanceBoard>(`/attendance?date=${date}`),
    refetchInterval: date === todayIst() ? 60_000 : false,
  });

export const useGymQr = (enabled: boolean) =>
  useQuery({
    queryKey: ['attendance', 'qr'],
    queryFn: () => api<GymQr>('/attendance/qr'),
    enabled,
    staleTime: Infinity,
  });
