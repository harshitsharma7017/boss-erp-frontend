import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { RosterWeek, UpsertRosterEntryRequest, UpsertRosterEntryResponse } from '@contract';
import { api } from '../../lib/api';

export const rosterKey = (weekStart: string) => ['roster', weekStart] as const;

export function useRosterWeek(weekStart: string) {
  return useQuery({
    queryKey: rosterKey(weekStart),
    queryFn: () => api<RosterWeek>(`/roster?week=${weekStart}`),
  });
}

/**
 * Edits are not optimistic (the server runs the rules). `scope` makes rapid edits run one after
 * another, so the last pick wins (R-14). The response carries the recalculated week.
 */
export function useUpsertEntry() {
  const queryClient = useQueryClient();
  return useMutation({
    scope: { id: 'roster-edit' },
    mutationFn: (body: UpsertRosterEntryRequest) =>
      api<UpsertRosterEntryResponse>('/roster/entries', { method: 'PUT', body }),
    onSuccess: ({ week }) => queryClient.setQueryData(rosterKey(week.weekStart), week),
  });
}

export function useClearEntry() {
  const queryClient = useQueryClient();
  return useMutation({
    scope: { id: 'roster-edit' },
    mutationFn: ({ trainerId, date }: { trainerId: string; date: string }) =>
      api<{ week: RosterWeek }>(`/roster/entries/${trainerId}/${date}`, { method: 'DELETE' }),
    onSuccess: ({ week }) => queryClient.setQueryData(rosterKey(week.weekStart), week),
  });
}
