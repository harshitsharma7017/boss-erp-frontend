import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  SettingsResponse,
  ShiftTypeDto,
  UpdateRosterSettingsRequest,
  UpdateShiftTypeRequest,
  UpdateShiftTypeResponse,
} from '@contract';
import { api } from '../../lib/api';

export const useShiftTypes = () =>
  useQuery({
    queryKey: ['shiftTypes'],
    queryFn: () => api<{ shiftTypes: ShiftTypeDto[] }>('/shift-types'),
  });

export const useSettings = () =>
  useQuery({ queryKey: ['settings'], queryFn: () => api<SettingsResponse>('/settings') });

/** Cover and hours on every roster week depend on these, so saving refreshes them all. */
function useRefreshAll() {
  const queryClient = useQueryClient();
  return () =>
    Promise.all(
      ['roster', 'shiftTypes', 'settings'].map((key) =>
        queryClient.invalidateQueries({ queryKey: [key] }),
      ),
    );
}

export function useUpdateShiftType() {
  const refresh = useRefreshAll();
  return useMutation({
    mutationFn: ({ code, ...body }: UpdateShiftTypeRequest & { code: string }) =>
      api<UpdateShiftTypeResponse>(`/shift-types/${code}`, { method: 'PUT', body }),
    onSuccess: refresh,
  });
}

export function useUpdateSettings() {
  const refresh = useRefreshAll();
  return useMutation({
    mutationFn: (body: UpdateRosterSettingsRequest) =>
      api<SettingsResponse>('/settings', { method: 'PUT', body }),
    onSuccess: refresh,
  });
}
