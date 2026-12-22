// Imports only `api` and the contract. The member's water (task 1): a daily total in ml and a goal, kept on
// the server so Home, the Water page and every phone agree. Home and the Water page share one query.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { WATER_DAY_MAX_ML, type MyWater, type WaterDay } from '@contract';
import { api } from '../../../lib/api';

const KEY = ['water'] as const;
/** Today and the seven days before it. */
const DAYS = 8;

export const useMyWater = () =>
  useQuery({
    queryKey: KEY,
    queryFn: () => api<MyWater>(`/members/me/water?days=${DAYS}`),
    retry: false,
  });

/** Sets a day's total. The screen changes at once; a failed write puts the server's figure back. */
export function useSetWaterDay() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ date, ml }: WaterDay) =>
      api<WaterDay>(`/members/me/water/days/${date}`, { method: 'PUT', body: { ml } }),
    onMutate: async ({ date, ml }) => {
      await queryClient.cancelQueries({ queryKey: KEY });
      queryClient.setQueryData<MyWater>(KEY, (old) =>
        old ? { ...old, days: old.days.map((d) => (d.date === date ? { ...d, ml } : d)) } : old,
      );
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: KEY }),
  });
}

export function useSetWaterGoal() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (goalMl: number) =>
      api<{ goalMl: number }>('/members/me/water/goal', { method: 'PUT', body: { goalMl } }),
    onSuccess: ({ goalMl }) =>
      queryClient.setQueryData<MyWater>(KEY, (old) => (old ? { ...old, goalMl } : old)),
  });
}

/**
 * Today's drops: one per `dropMl` up to the goal (more if the member drank past it). Tapping an empty drop
 * fills up to it; tapping a full one empties from it. Null until the water has loaded.
 */
export function useWaterToday() {
  const query = useMyWater();
  const set = useSetWaterDay();
  const data = query.data;
  if (!data) return { query, today: null };
  const day = data.days.find((d) => d.date === data.today) ?? { date: data.today, ml: 0 };
  const count = Math.floor(day.ml / data.dropMl);
  const glasses = Math.max(Math.round(data.goalMl / data.dropMl), count);
  const save = (ml: number) =>
    set.mutate({ date: data.today, ml: Math.min(WATER_DAY_MAX_ML, Math.max(0, ml)) });
  return {
    query,
    error: set.error,
    today: {
      date: data.today,
      ml: day.ml,
      goalMl: data.goalMl,
      dropMl: data.dropMl,
      count,
      glasses,
      filled: Array.from({ length: glasses }, (_, i) => i < count),
      tap: (i: number) => save((i < count ? i : i + 1) * data.dropMl),
      add: () => save(day.ml + data.dropMl),
      undo: () => save(day.ml - data.dropMl),
    },
  };
}
