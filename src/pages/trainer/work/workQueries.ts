import { createPreviewStore, usePreviewStore } from '../../../preview/store';
import {
  ready,
  usePreviewMutation,
  type ReadResult,
  type WriteResult,
} from '../../../preview/queries';
import type { MyWork, TaskStatus } from '../../../preview/types/team';
import type { PublicUser } from '@contract';
import { demoMyWork } from './demoData';

// shortcut: sample hooks, no team API yet; replace each body with useQuery/useMutation on api()
const work = createPreviewStore(() => demoMyWork());

/** The signed-in trainer's targets and tasks (the API will scope them to the session; here `me` is put in). */
export function useMyWork(me: PublicUser): ReadResult<MyWork> {
  const [data] = usePreviewStore(work);
  return ready({
    ...data,
    targets: data.targets.map((t) => ({ ...t, staff: me })),
    tasks: data.tasks.map((t) => ({ ...t, assignee: me })),
  });
}

/** Done sets `doneAt` to now and any other status clears it. `overdue` stays as stored. */
export function useMoveMyTask(): WriteResult<{ id: string; status: TaskStatus }, void> {
  return usePreviewMutation(({ id, status }: { id: string; status: TaskStatus }) =>
    work.set((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) =>
        t.id === id
          ? { ...t, status, doneAt: status === 'done' ? new Date().toISOString() : null }
          : t,
      ),
    })),
  );
}

/** A trainer reports progress on a custom target; the other metrics are counted by the system. */
export function useMyCustomProgress(): WriteResult<{ id: string; actual: number }, void> {
  return usePreviewMutation(({ id, actual }: { id: string; actual: number }) =>
    work.set((prev) => ({
      ...prev,
      targets: prev.targets.map((t) => (t.id === id ? { ...t, actual } : t)),
    })),
  );
}
