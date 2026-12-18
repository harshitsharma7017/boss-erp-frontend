import { createPreviewStore, usePreviewStore } from '../../preview/store';
import {
  ready,
  usePreviewMutation,
  type ReadResult,
  type WriteResult,
} from '../../preview/queries';
import {
  DEMO_SETTINGS,
  DEMO_TRANSCRIPT,
  demoCalls,
  type Call,
  type Settings,
  type TranscriptLine,
} from './demoData';

// shortcut: sample hooks, no AI calls API yet; replace each body with useQuery/useMutation on api()
const settings = createPreviewStore<Settings>(() => ({ ...DEMO_SETTINGS }));

export function useCalls(): ReadResult<Call[]> {
  return ready(demoCalls());
}

export function useTranscript(callId: string): ReadResult<TranscriptLine[]> {
  return ready(callId === 'c1' ? DEMO_TRANSCRIPT : []);
}

export function useCallSettings(): ReadResult<Settings> {
  return ready(usePreviewStore(settings)[0]);
}

export type SettingsInput = Pick<Settings, 'from' | 'to' | 'greeting'>;

/** Saves the hours and the greeting in memory only: no call is changed. */
export function useSaveCallSettings(): WriteResult<SettingsInput, void> {
  return usePreviewMutation((input: SettingsInput) =>
    settings.set((prev) => ({ ...prev, ...input })),
  );
}
