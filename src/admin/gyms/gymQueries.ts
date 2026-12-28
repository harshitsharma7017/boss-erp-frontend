import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { CreateGym, GymList, GymResponse, UpdateGym } from '@contract';
import { api } from '../../lib/api';

/** Every gym for the owner (archived ones too); staff and members get only their own. */
export function useGyms(enabled = true) {
  return useQuery({
    queryKey: ['gyms'],
    enabled,
    staleTime: 60_000,
    queryFn: () => api<GymList>('/gyms'),
  });
}

export function useCreateGym() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: CreateGym) => api<GymResponse>('/gyms', { method: 'POST', body }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['gyms'] }),
  });
}

export function useUpdateGym() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, ...body }: UpdateGym & { id: string }) =>
      api<GymResponse>(`/gyms/${id}`, { method: 'PATCH', body }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['gyms'] }),
  });
}
