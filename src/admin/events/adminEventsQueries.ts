import { useInfiniteQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import type {
  AdminEvent,
  AdminEventScope,
  AdminEventsPage,
  CreateEvent,
  UpdateEvent,
} from '@contract';
import { api } from '../../lib/api';

export const useAdminEvents = (scope: AdminEventScope) =>
  useInfiniteQuery({
    queryKey: ['admin', 'events', scope],
    queryFn: ({ pageParam }) =>
      api<AdminEventsPage>(
        `/admin/events?scope=${scope}${pageParam ? `&cursor=${encodeURIComponent(pageParam)}` : ''}`,
      ),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
  });

type Saved = { event: AdminEvent };

/** Create, edit and cancel; each refreshes the staff lists. */
export function useEventMutations() {
  const queryClient = useQueryClient();
  const onSuccess = () => void queryClient.invalidateQueries({ queryKey: ['admin', 'events'] });
  return {
    create: useMutation({
      mutationFn: (body: CreateEvent) => api<Saved>('/admin/events', { method: 'POST', body }),
      onSuccess,
    }),
    update: useMutation({
      mutationFn: ({ id, ...body }: UpdateEvent & { id: string }) =>
        api<Saved>(`/admin/events/${id}`, { method: 'PATCH', body }),
      onSuccess,
    }),
    cancel: useMutation({
      mutationFn: ({ id, reason }: { id: string; reason?: string }) =>
        api<Saved>(`/admin/events/${id}/cancel`, { method: 'POST', body: { reason } }),
      onSuccess,
    }),
  };
}
