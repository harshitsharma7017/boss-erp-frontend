import { createPreviewStore, usePreviewStore } from '../../preview/store';
import {
  ready,
  usePreviewMutation,
  type ReadResult,
  type WriteResult,
} from '../../preview/queries';
import type { KpiTargets } from '../../preview/types/analytics';
import type { StaffMetric, StaffTarget, Task, TaskStatus } from '../../preview/types/team';
import { BOSS, TASK_PEOPLE, demoKpiTargets, demoStaffTargets, demoTasks } from './demoData';

// shortcut: sample hooks, no team API yet; replace each body with useQuery/useMutation on api()
const tasks = createPreviewStore(() => demoTasks());
const targets = createPreviewStore(() => demoStaffTargets());
const kpi = createPreviewStore(() => demoKpiTargets());

const person = (id: string) => TASK_PEOPLE.find((p) => p.id === id) ?? BOSS;

export interface TaskInput {
  title: string;
  note: string;
  assigneeId: string;
  dueOn: string | null;
}

export function useTeamTasks(): ReadResult<Task[]> {
  return ready(usePreviewStore(tasks)[0]);
}

export function useCreateTask(viewerId: string): WriteResult<TaskInput, Task> {
  return usePreviewMutation((input: TaskInput) => {
    const created: Task = {
      id: `task-new-${Date.now()}-${tasks.get().length}`,
      title: input.title,
      note: input.note,
      assignee: person(input.assigneeId),
      createdBy: person(viewerId),
      dueOn: input.dueOn,
      status: 'plan',
      doneAt: null,
      overdue: false,
    };
    tasks.set((prev) => [created, ...prev]);
    return created;
  });
}

export function useUpdateTask(): WriteResult<TaskInput & { id: string }, void> {
  return usePreviewMutation(({ id, ...input }: TaskInput & { id: string }) => {
    tasks.set((prev) =>
      prev.map((t) =>
        t.id === id
          ? {
              ...t,
              title: input.title,
              note: input.note,
              assignee: person(input.assigneeId),
              dueOn: input.dueOn,
            }
          : t,
      ),
    );
  });
}

/** Done sets `doneAt` to now and any other status clears it. `overdue` stays as stored (the API owns it). */
export function useMoveTask(): WriteResult<{ id: string; status: TaskStatus }, void> {
  return usePreviewMutation(({ id, status }: { id: string; status: TaskStatus }) => {
    tasks.set((prev) =>
      prev.map((t) =>
        t.id === id
          ? { ...t, status, doneAt: status === 'done' ? new Date().toISOString() : null }
          : t,
      ),
    );
  });
}

export function useDeleteTask(): WriteResult<string, void> {
  return usePreviewMutation((id: string) => tasks.set((prev) => prev.filter((t) => t.id !== id)));
}

export function useStaffTargets(month: string): ReadResult<StaffTarget[]> {
  return ready(usePreviewStore(targets)[0].filter((t) => t.month === month));
}

export interface TargetInput {
  id?: string;
  staffId: string;
  month: string;
  metric: StaffMetric;
  label: string | null;
  target: number;
}

/** A new target starts at 0 actual: the figure comes from the API when this is live. */
export function usePutStaffTarget(): WriteResult<TargetInput, void> {
  return usePreviewMutation((input: TargetInput) => {
    targets.set((prev) => {
      const unit = input.metric === 'collections' ? 'paise' : 'count';
      if (input.id) {
        return prev.map((t) =>
          t.id === input.id
            ? { ...t, metric: input.metric, label: input.label, target: input.target, unit }
            : t,
        );
      }
      const staff = person(input.staffId);
      return [
        ...prev,
        {
          id: `st-new-${Date.now()}-${prev.length}`,
          staff,
          month: input.month,
          metric: input.metric,
          label: input.label,
          target: input.target,
          actual: 0,
          unit,
        },
      ];
    });
  });
}

export function useDeleteStaffTarget(): WriteResult<string, void> {
  return usePreviewMutation((id: string) => targets.set((prev) => prev.filter((t) => t.id !== id)));
}

/** A person reports progress on a custom target. Other metrics are counted by the API. */
export function useCustomProgress(): WriteResult<{ id: string; actual: number }, void> {
  return usePreviewMutation(({ id, actual }: { id: string; actual: number }) =>
    targets.set((prev) => prev.map((t) => (t.id === id ? { ...t, actual } : t))),
  );
}

export function useKpiTargets(month: string): ReadResult<KpiTargets> {
  const [all] = usePreviewStore(kpi);
  return ready(all.find((k) => k.month === month) ?? { month, targets: {} });
}

export function usePutKpiTargets(): WriteResult<KpiTargets, void> {
  return usePreviewMutation((next: KpiTargets) =>
    kpi.set((prev) => [...prev.filter((k) => k.month !== next.month), next]),
  );
}
