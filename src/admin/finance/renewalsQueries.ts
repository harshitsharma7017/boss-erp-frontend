import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ContactChannel, ContactResponse, RenewalState, RenewalsList } from '@contract';
import { api } from '../../lib/api';
import { RENEWALS_KEY } from './renewalCount';

/** One renewals view (due, overdue or lapsed): at most 200 rows, and `total` for the whole view. */
export const useRenewals = (view: RenewalState) =>
  useQuery({
    queryKey: [...RENEWALS_KEY, 'list', view],
    queryFn: () => api<RenewalsList>(`/admin/renewals?view=${view}`),
    retry: false,
  });

/** Logs that staff opened WhatsApp or SMS for a member. The server sends nothing; it only records the tap. */
export function useLogContact() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ membershipId, channel }: { membershipId: string; channel: ContactChannel }) =>
      api<ContactResponse>(`/admin/renewals/${membershipId}/contacts`, {
        method: 'POST',
        body: { channel },
      }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: RENEWALS_KEY }),
  });
}
