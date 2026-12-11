import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { Booking, BookingSuggestion, CreateBooking } from '@contract';
import { api } from '../../../lib/api';
import { MATCHES_KEY } from './buddyQueries';

export type BookingScope = 'upcoming' | 'past';
export const bookingsKey = (scope: BookingScope) => ['buddy', 'bookings', scope] as const;

export const useBookings = (scope: BookingScope) =>
  useQuery({
    queryKey: bookingsKey(scope),
    queryFn: () => api<{ bookings: Booking[] }>(`/buddy/bookings?scope=${scope}`),
    retry: false,
  });

export const useBookingSuggestion = (matchId: string, enabled = true) =>
  useQuery({
    queryKey: ['buddy', 'bookingSuggestion', matchId],
    queryFn: () => api<BookingSuggestion>(`/buddy/matches/${matchId}/booking-suggestion`),
    enabled,
    retry: false,
    staleTime: 0,
  });

function useRefreshBookings() {
  const qc = useQueryClient();
  return () =>
    Promise.all([
      qc.invalidateQueries({ queryKey: ['buddy', 'bookings'] }),
      qc.invalidateQueries({ queryKey: MATCHES_KEY }),
      qc.invalidateQueries({ queryKey: ['notifications'] }),
    ]);
}

/** An empty body books the suggested time; pass date and startTime to pick another. */
export function useBook(matchId: string) {
  const refresh = useRefreshBookings();
  return useMutation({
    mutationFn: (body: CreateBooking = {}) =>
      api<{ booking: Booking }>(`/buddy/matches/${matchId}/book`, { method: 'POST', body }),
    onSuccess: () => refresh(),
  });
}

export function useCancelBooking() {
  const refresh = useRefreshBookings();
  return useMutation({
    mutationFn: (id: string) => api(`/buddy/bookings/${id}/cancel`, { method: 'POST' }),
    onSuccess: () => refresh(),
  });
}
