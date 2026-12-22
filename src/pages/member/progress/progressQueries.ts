// Imports only `api` and the contract. The member's own progress (task 6): measurements, the progress
// view, badges and AI suggestions. Every write refreshes PROGRESS_KEY (the view, badges and levels).
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  PROGRESS_AI_CONSENT_VERSION,
  type AddMeasurement,
  type Badges,
  type InsightLang,
  type InsightSet,
  type MeasurementResponse,
  type Progress,
  type ProgressConsentStatus,
} from '@contract';
import { api } from '../../../lib/api';

export const PROGRESS_KEY = ['progress'] as const;

function useRefresh() {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: PROGRESS_KEY }),
      // A measurement or a badge can change the member's points.
      queryClient.invalidateQueries({ queryKey: ['levels'] }),
    ]);
}

export const useProgress = () =>
  useQuery({
    queryKey: [...PROGRESS_KEY, 'view'],
    queryFn: () => api<Progress>('/members/me/progress'),
    retry: false,
  });

/** The ten badges for the Profile card. */
export const useBadges = () =>
  useQuery({
    queryKey: [...PROGRESS_KEY, 'badges'],
    queryFn: () => api<Badges>('/members/me/badges'),
    retry: false,
  });

export type MeasurementInput = Required<Pick<AddMeasurement, 'date' | 'weightKg'>> &
  Pick<AddMeasurement, 'bodyFatPct' | 'waistCm'>;

/** One measurement a day: a second one the same day replaces it. Badges and figures come back from the server. */
export function useAddMeasurement() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (body: MeasurementInput) =>
      api<MeasurementResponse>('/members/me/measurements', { method: 'POST', body }),
    onSuccess: refresh,
  });
}

/** A member deletes only their own entries; a staff entry answers 403 `staff_entry`. */
export function useDeleteMeasurement() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (id: string) => api<null>(`/members/me/measurements/${id}`, { method: 'DELETE' }),
    onSuccess: refresh,
  });
}

export function useGiveConsent() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: () =>
      api<ProgressConsentStatus>('/members/me/progress/consent', {
        method: 'POST',
        body: { version: PROGRESS_AI_CONSENT_VERSION },
      }),
    onSuccess: refresh,
  });
}

/** Stops the suggestions; the server deletes every stored set. */
export function useWithdrawConsent() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: () =>
      api<ProgressConsentStatus>('/members/me/progress/consent', { method: 'DELETE' }),
    onSuccess: refresh,
  });
}

/** Today's suggestions in a language: the stored set if there is one, else one call to the model. */
export function useGenerateInsights() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (lang: InsightLang) =>
      api<InsightSet>('/members/me/progress/insights', { method: 'POST', body: { lang } }),
    onSuccess: (set) => queryClient.setQueryData([...PROGRESS_KEY, 'insights', set.lang], set),
  });
}
