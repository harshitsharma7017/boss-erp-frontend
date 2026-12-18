// shortcut: mirror of planned contract (finance-analytics-plan 4.1); delete when @contract has it
import type { PublicUser } from '@contract';

export const STAFF_METRICS = [
  'memberships_sold',
  'renewals_sold',
  'leads_converted',
  'collections',
  'active_clients',
  'custom',
] as const;
export type StaffMetric = (typeof STAFF_METRICS)[number];

export const TASK_STATUSES = ['plan', 'in_progress', 'done'] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];

export const TASK_TITLE_MAX = 120;

export interface StaffTarget {
  id: string;
  staff: PublicUser;
  /** "YYYY-MM" */
  month: string;
  metric: StaffMetric;
  label: string | null;
  target: number;
  actual: number;
  unit: 'count' | 'paise';
}

export interface Task {
  id: string;
  title: string;
  note: string;
  assignee: PublicUser;
  createdBy: PublicUser;
  dueOn: string | null;
  status: TaskStatus;
  doneAt: string | null;
  overdue: boolean;
}

export interface MyWork {
  month: string;
  targets: StaffTarget[];
  tasks: Task[];
}
