// Imports only `api` and the contract. The member's plan (task 5): the server stores the five answers and
// looks the week and the food day up from them on every read.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { MyPlan, PlanInput } from '@contract';
import { api } from '../../../lib/api';

const KEY = ['plan'] as const;

export const useMyPlan = () =>
  useQuery({ queryKey: KEY, queryFn: () => api<MyPlan>('/members/me/plan'), retry: false });

export function useSavePlan() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: PlanInput) =>
      api<MyPlan>('/members/me/plan', { method: 'PUT', body: input }),
    onSuccess: (data) => queryClient.setQueryData(KEY, data),
  });
}

export function useClearPlan() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => api<null>('/members/me/plan', { method: 'DELETE' }),
    onSuccess: () => queryClient.setQueryData<MyPlan>(KEY, { plan: null }),
  });
}
