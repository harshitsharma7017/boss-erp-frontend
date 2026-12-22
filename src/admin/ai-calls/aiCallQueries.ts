// Imports only `api` and the contract. The AI receptionist's log and settings (task 17): calls arrive
// from the provider's webhook; staff read them, the owner changes the settings.
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { CallRow, CallSettings, CallStatus, UpdateCallSettings } from '@contract';
import { CALL_VIEWS } from '@contract';
import { api } from '../../lib/api';

export type CallView = (typeof CALL_VIEWS)[number];
const KEY = ['ai-calls'] as const;

export const useCalls = (view: CallView) =>
  useInfiniteQuery({
    queryKey: [...KEY, 'list', view],
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) => {
      const q = new URLSearchParams({ view });
      if (pageParam) q.set('cursor', pageParam);
      return api<{ calls: CallRow[]; nextCursor: string | null }>(`/admin/ai-calls?${q}`);
    },
    getNextPageParam: (last) => last.nextCursor,
    retry: false,
  });

export const useCallStatus = () =>
  useQuery({
    queryKey: [...KEY, 'status'],
    queryFn: () => api<CallStatus>('/admin/ai-calls/status'),
    retry: false,
  });

/** No cache: a transcript is fetched each time it is opened and dropped when it closes. */
export const useTranscript = (callId: string) =>
  useQuery({
    queryKey: [...KEY, 'transcript', callId],
    queryFn: () =>
      api<{ lines: { from: 'assistant' | 'caller'; text: string }[] }>(
        `/admin/ai-calls/${callId}/transcript`,
      ),
    gcTime: 0,
    retry: false,
  });

export const useCallSettings = () =>
  useQuery({
    queryKey: [...KEY, 'settings'],
    queryFn: () => api<CallSettings>('/admin/ai-calls/settings'),
    retry: false,
  });

/** Owner only. Switching on or off changes the status too. */
export function useSaveCallSettings() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (patch: UpdateCallSettings) =>
      api<CallSettings>('/admin/ai-calls/settings', { method: 'PATCH', body: patch }),
    onSuccess: (saved) => {
      queryClient.setQueryData([...KEY, 'settings'], saved);
      void queryClient.invalidateQueries({ queryKey: [...KEY, 'status'] });
    },
  });
}
