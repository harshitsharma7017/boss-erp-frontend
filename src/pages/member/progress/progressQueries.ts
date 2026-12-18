import { createPreviewStore, usePreviewStore } from '../../../preview/store';
import {
  ready,
  usePreviewMutation,
  type ReadResult,
  type WriteResult,
} from '../../../preview/queries';
import type { InsightSet, Measurement, Progress } from '../../../preview/types/progress';
import { demoInsights, demoProgress } from './demoData';

// shortcut: sample hooks, no progress API yet; replace each body with useQuery/useMutation on api()
const progress = createPreviewStore(() => demoProgress());

export function useProgress(): ReadResult<Progress> {
  return ready(usePreviewStore(progress)[0]);
}

export interface MeasurementInput {
  date: string;
  weightKg: number;
  bodyFatPct: number | null;
  waistCm: number | null;
}

/**
 * Adds a row to the list and the chart. The weight change and the badges are not recalculated here (the system
 * owns them); the page says so.
 */
export function useAddMeasurement(): WriteResult<MeasurementInput, void> {
  return usePreviewMutation((input: MeasurementInput) =>
    progress.set((prev) => ({
      ...prev,
      measurements: [
        ...prev.measurements,
        {
          ...input,
          id: `m-new-${Date.now()}-${prev.measurements.length}`,
          recordedByRole: 'member' as const,
        },
      ].sort((a, b) => a.date.localeCompare(b.date)) as Measurement[],
    })),
  );
}

export function useDeleteMeasurement(): WriteResult<string, void> {
  return usePreviewMutation((id: string) =>
    progress.set((prev) => ({
      ...prev,
      measurements: prev.measurements.filter((m) => m.id !== id),
    })),
  );
}

/** Agreeing to the AI text: kept in memory only ("not recorded in this preview"). */
export function useGiveConsent(): WriteResult<void, void> {
  return usePreviewMutation(() =>
    progress.set((prev) => ({ ...prev, insights: { ...prev.insights, consented: true } })),
  );
}

/** The sample suggestions in the app language. Never calls an AI. */
export function useSampleInsights(lang: string): ReadResult<InsightSet> {
  return ready(demoInsights(lang === 'hi' ? 'hi' : 'en'));
}
