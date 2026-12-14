import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  CreateMeal,
  DietAiStatus,
  DietDay,
  MealResponse,
  NutritionGoals,
  UpdateMeal,
  UpdateNutritionGoals,
} from '@contract';
import { api } from '../../../lib/api';
import { DASHBOARD_KEY } from '../home/homeQueries';

export const DIET_KEY = ['diet'] as const;

/** One day of the diary. `date` undefined asks the server for today (IST). */
export const useDietDay = (date?: string) =>
  useQuery({
    queryKey: [...DIET_KEY, 'day', date ?? 'today'],
    queryFn: () => api<DietDay>(`/diet/day${date ? `?date=${date}` : ''}`),
    staleTime: 30_000,
  });

export const useNutritionGoals = (enabled = true) =>
  useQuery({
    queryKey: [...DIET_KEY, 'goals'],
    queryFn: () => api<NutritionGoals>('/diet/goals'),
    enabled,
  });

/** Every write refreshes the diary and the Home card. */
function useDietMutation<V, R>(fn: (v: V) => Promise<R>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: DIET_KEY });
      void queryClient.invalidateQueries({ queryKey: DASHBOARD_KEY });
    },
  });
}

export const useCreateMeal = () =>
  useDietMutation((body: CreateMeal) => api<MealResponse>('/diet/meals', { method: 'POST', body }));

export const useUpdateMeal = () =>
  useDietMutation(({ id, body }: { id: string; body: UpdateMeal }) =>
    api<MealResponse>(`/diet/meals/${id}`, { method: 'PUT', body }),
  );

export const useDeleteMeal = () =>
  useDietMutation((id: string) => api<null>(`/diet/meals/${id}`, { method: 'DELETE' }));

export const useSaveGoals = () =>
  useDietMutation((body: UpdateNutritionGoals) =>
    api<NutritionGoals>('/diet/goals', { method: 'PUT', body }),
  );

/** Give (POST) or withdraw (DELETE) the photo-estimate consent. */
export const useConsent = () =>
  useDietMutation((agree: boolean) =>
    agree
      ? api<DietAiStatus>('/diet/consent', { method: 'POST', body: { version: 'diet-ai-v1' } })
      : api<DietAiStatus>('/diet/consent', { method: 'DELETE' }),
  );

/** Invalidate the diary after an estimate created a draft outside a mutation hook. */
export function useRefreshDiet() {
  const queryClient = useQueryClient();
  return () => {
    void queryClient.invalidateQueries({ queryKey: DIET_KEY });
    void queryClient.invalidateQueries({ queryKey: DASHBOARD_KEY });
  };
}
