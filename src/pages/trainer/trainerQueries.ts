import { useQuery } from '@tanstack/react-query';
import type { MyAttendance, MyRosterWeek, NotificationsResponse } from '@contract';
import { api } from '../../lib/api';

export const useMyWeek = (week: string) =>
  useQuery({
    queryKey: ['roster', 'me', week],
    queryFn: () => api<MyRosterWeek>(`/roster/me?week=${week}`),
  });

export const useMyAttendance = () =>
  useQuery({
    queryKey: ['attendance', 'me'],
    queryFn: () => api<MyAttendance>('/attendance/me'),
  });

export const useNotificationPreview = () =>
  useQuery({
    queryKey: ['notifications', 'preview'],
    queryFn: () => api<NotificationsResponse>('/notifications?limit=4'),
  });
