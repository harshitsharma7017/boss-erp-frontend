import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import type { EventsPage, GymEvent } from '@contract';
import { api } from '../../../lib/api';

export const useEvents = () =>
  useInfiniteQuery({
    queryKey: ['events', 'list'],
    queryFn: ({ pageParam }) =>
      api<EventsPage>(`/events${pageParam ? `?cursor=${encodeURIComponent(pageParam)}` : ''}`),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });

export const useEvent = (id: string) =>
  useQuery({
    queryKey: ['events', 'one', id],
    queryFn: () => api<{ event: GymEvent }>(`/events/${id}`),
    retry: false,
  });
