import { createPreviewStore, usePreviewStore } from '../../preview/store';
import {
  ready,
  usePreviewMutation,
  type ReadResult,
  type WriteResult,
} from '../../preview/queries';
import { demoAbsences, type Absences } from './demoData';

// shortcut: sample hooks, no absences API yet; replace each body with useQuery/useMutation on api()
const absences = createPreviewStore(() => demoAbsences());
/** Ids marked as contacted, in memory only. */
const contacted = createPreviewStore<string[]>([]);

export function useAbsences(): ReadResult<Absences> {
  return ready(usePreviewStore(absences)[0]);
}

export function useContacted(): string[] {
  return usePreviewStore(contacted)[0];
}

/** Marks a member as contacted, or takes it back. Local only: nobody is told. */
export function useToggleContacted(): WriteResult<string, void> {
  return usePreviewMutation((id: string) =>
    contacted.set((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id])),
  );
}
