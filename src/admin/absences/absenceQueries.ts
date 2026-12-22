// Imports only `api` and the contract. Members who stopped coming (task 18): the server decides who is
// away and sends the alerts; staff mark who they have contacted.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { Absences, AwayRow } from '@contract';
import { api } from '../../lib/api';

const KEY = ['absences'] as const;

export const useAbsences = () =>
  useQuery({ queryKey: KEY, queryFn: () => api<Absences>('/admin/absences'), retry: false });

/** Marks a member as contacted, or takes it back. The row comes back with who and when. */
export function useSetContacted() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ memberId, contacted }: { memberId: string; contacted: boolean }) =>
      api<{ row: AwayRow }>(`/admin/absences/${memberId}/contacted`, {
        method: 'PUT',
        body: { contacted },
      }),
    onSuccess: ({ row }) =>
      queryClient.setQueryData<Absences>(KEY, (old) =>
        old
          ? { ...old, away: old.away.map((a) => (a.member.id === row.member.id ? row : a)) }
          : old,
      ),
  });
}
