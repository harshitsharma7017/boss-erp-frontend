// Imports only `api` and the contract. Team tasks, staff targets and KPI targets (task 9 and 17).
// Every write refreshes the whole TEAM_KEY tree (and the KPI tiles), so the board, targets and tiles agree.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  KpiTargets,
  PublicUser,
  PutKpiTargets,
  PutStaffTarget,
  StaffMetric,
  StaffTargetResponse,
  StaffTargets,
  Task,
  TaskResponse,
  TaskStatus,
  TasksResponse,
  UserListItem,
} from '@contract';
import { api } from '../../lib/api';
import { KPIS_KEY } from '../overview/kpiQueries';

// An admin's own targets (the My targets tab) use the same hooks as the trainer's My work page.
export { useCustomProgress, useMyWork } from '../../pages/trainer/work/workQueries';

export const TEAM_KEY = ['team'] as const;

function useRefresh() {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: TEAM_KEY }),
      queryClient.invalidateQueries({ queryKey: KPIS_KEY }),
    ]);
}

/**
 * Who a task or target can belong to: the owner gives tasks to anyone on staff, an admin to themself and
 * the trainers. Targets go to admins and trainers. Shares the Staff Directory's cached list.
 */
export const useStaffPeople = () =>
  useQuery({
    queryKey: ['users'],
    queryFn: () => api<{ users: UserListItem[] }>('/users'),
    select: (d): PublicUser[] =>
      d.users
        .filter((u) => u.role !== 'member' && u.status === 'active')
        .map(({ id, firstName, role }) => ({ id, firstName, role })),
  });

export interface TaskInput {
  title: string;
  note: string;
  assigneeId: string;
  dueOn: string | null;
}

export const useTeamTasks = () =>
  useQuery({
    queryKey: [...TEAM_KEY, 'tasks'],
    queryFn: () => api<TasksResponse>('/admin/tasks'),
    select: (d): Task[] => d.tasks,
    retry: false,
  });

export function useCreateTask() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: async (input: TaskInput) =>
      (
        await api<TaskResponse>('/admin/tasks', {
          method: 'POST',
          body: { ...input, clientId: crypto.randomUUID() },
        })
      ).task,
    onSuccess: refresh,
  });
}

export function useUpdateTask() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: async ({ id, ...input }: TaskInput & { id: string }) =>
      (await api<TaskResponse>(`/admin/tasks/${id}`, { method: 'PATCH', body: input })).task,
    onSuccess: refresh,
  });
}

/** Done sets `doneAt` on the server and any other status clears it. */
export function useMoveTask() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: async ({ id, status }: { id: string; status: TaskStatus }) =>
      (await api<TaskResponse>(`/admin/tasks/${id}`, { method: 'PATCH', body: { status } })).task,
    onSuccess: refresh,
  });
}

export function useDeleteTask() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (id: string) => api<null>(`/admin/tasks/${id}`, { method: 'DELETE' }),
    onSuccess: refresh,
  });
}

export const useStaffTargets = (month: string) =>
  useQuery({
    queryKey: [...TEAM_KEY, 'targets', month],
    queryFn: () => api<StaffTargets>(`/admin/staff-targets?month=${month}`),
    select: (d) => d.targets,
    retry: false,
  });

export interface TargetInput {
  /** The target being edited, if any. */
  id?: string;
  /** What it was before, so a change of metric or name replaces it instead of adding a second one. */
  previous?: { metric: StaffMetric; label: string | null };
  staffId: string;
  month: string;
  metric: StaffMetric;
  label: string | null;
  target: number;
}

/**
 * The server keeps one target per staff member, month, metric and (custom) name, so a PUT with the same
 * four replaces it. Editing to another metric or name adds the new one, then deletes the old one.
 */
export function usePutStaffTarget() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: async ({ id, previous, ...input }: TargetInput) => {
      const body: PutStaffTarget = {
        ...input,
        label: input.metric === 'custom' ? input.label : null,
      };
      const { target } = await api<StaffTargetResponse>('/admin/staff-targets', {
        method: 'PUT',
        body,
      });
      const moved =
        id && previous && (previous.metric !== input.metric || previous.label !== body.label);
      if (moved && target.id !== id) {
        await api<null>(`/admin/staff-targets/${id}`, { method: 'DELETE' });
      }
      return target;
    },
    onSettled: refresh,
  });
}

export function useDeleteStaffTarget() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (id: string) => api<null>(`/admin/staff-targets/${id}`, { method: 'DELETE' }),
    onSuccess: refresh,
  });
}

export const useKpiTargets = (month: string) =>
  useQuery({
    queryKey: [...TEAM_KEY, 'kpi', month],
    queryFn: () => api<KpiTargets>(`/admin/kpi-targets?month=${month}`),
    retry: false,
  });

export function usePutKpiTargets() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (body: PutKpiTargets) =>
      api<KpiTargets>('/admin/kpi-targets', { method: 'PUT', body }),
    onSuccess: refresh,
  });
}
