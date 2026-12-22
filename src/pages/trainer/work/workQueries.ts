// Imports only `api` and the contract. The signed-in admin's or trainer's own targets and tasks (task 9).
// Writes refresh the whole ['team'] tree, so the owner's and admin's Team page agrees on the same device.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { MyWork, StaffTargetResponse, TaskResponse, TaskStatus } from '@contract';
import { api } from '../../../lib/api';

function useRefresh() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: ['team'] });
}

/** The signed-in admin's or trainer's own targets (with actuals) and tasks. */
export const useMyWork = () =>
  useQuery({
    queryKey: ['team', 'mine'],
    queryFn: () => api<MyWork>('/staff/me/work'),
    retry: false,
  });

/** A person reports progress on their own custom target. Other metrics are counted by the server. */
export function useCustomProgress() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: async ({ id, actual }: { id: string; actual: number }) =>
      (
        await api<StaffTargetResponse>(`/staff/me/targets/${id}/progress`, {
          method: 'PATCH',
          body: { manualProgress: actual },
        })
      ).target,
    onSuccess: refresh,
  });
}

/** An admin or trainer moves one of their own tasks. */
export function useMoveMyTask() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: async ({ id, status }: { id: string; status: TaskStatus }) =>
      (
        await api<TaskResponse>(`/staff/me/tasks/${id}/status`, {
          method: 'POST',
          body: { status },
        })
      ).task,
    onSuccess: refresh,
  });
}
