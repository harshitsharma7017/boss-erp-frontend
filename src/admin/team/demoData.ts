// shortcut: sample data, no team API yet; replace when /admin/tasks, /admin/staff-targets and /admin/kpi-targets exist
// Everything on the Team page and the trainer My work page comes from here and nowhere else.
import type { PublicUser } from '@contract';
import { addDays, todayIst } from '../../lib/dates';
import { addMonths } from '../../lib/dates';
import type { KpiTargets } from '../../preview/types/analytics';
import type { StaffTarget, Task } from '../../preview/types/team';

const user = (id: string, firstName: string, role: PublicUser['role']): PublicUser => ({
  id,
  firstName,
  role,
});

export const BOSS = user('u-boss', 'Boss', 'owner');
export const PRIYA = user('u-priya', 'Priya', 'admin');
export const RAHUL = user('u-rahul', 'Rahul', 'trainer');
export const NEHA = user('u-neha', 'Neha', 'trainer');
export const AMIT = user('u-amit', 'Amit', 'trainer');
export const SANA = user('u-sana', 'Sana', 'trainer');
export const VIKRAM = user('u-vikram', 'Vikram', 'trainer');

/** Everyone a task or a target can belong to: the admin and the five trainers (and the owner for tasks). */
export const STAFF: PublicUser[] = [PRIYA, RAHUL, NEHA, AMIT, SANA, VIKRAM];
export const TASK_PEOPLE: PublicUser[] = [BOSS, ...STAFF];

/** The sample admin is Priya and the sample owner is Boss: who "me" is on this preview. */
export const sampleViewer = (role: 'owner' | 'admin'): PublicUser =>
  role === 'owner' ? BOSS : PRIYA;

const at = (date: string) => `${date}T10:00:00.000Z`;

/** Seven sample tasks; every date is relative to `today` (IST). */
export function demoTasks(today: string = todayIst()): Task[] {
  const day = (n: number) => addDays(today, n);
  const task = (
    n: number,
    title: string,
    note: string,
    assignee: PublicUser,
    status: Task['status'],
    extra: Partial<Task> = {},
  ): Task => ({
    id: `task-${n}`,
    title,
    note,
    assignee,
    createdBy: BOSS,
    dueOn: null,
    status,
    doneAt: null,
    overdue: false,
    ...extra,
  });
  return [
    task(
      1,
      'Call back Karan about a Pilates trial',
      'He asked for a weekday evening slot.',
      PRIYA,
      'in_progress',
      {
        dueOn: day(0),
      },
    ),
    task(
      2,
      'Renewal calls: Aarav and Meera',
      'Both end next week. Offer the 3 month plan.',
      PRIYA,
      'plan',
      {
        dueOn: day(1),
      },
    ),
    task(3, 'Deep-clean the cardio zone', 'Treadmills, bikes and the mats.', AMIT, 'plan', {
      dueOn: day(2),
    }),
    task(
      4,
      'Plan January HYROX bootcamp batch',
      'Draft the timings and a cap of 12.',
      RAHUL,
      'plan',
      {
        dueOn: day(6),
      },
    ),
    task(
      5,
      "Check Diya's squat form",
      'She has missed two weeks. Go gently.',
      NEHA,
      'in_progress',
      {
        createdBy: PRIYA,
        dueOn: day(-1),
        overdue: true,
      },
    ),
    task(6, 'Update the batch timings board', 'Use the new January timings.', PRIYA, 'done', {
      doneAt: at(day(-2)),
    }),
    task(7, 'Restock shaker bottles', 'Twenty bottles from the usual shop.', SANA, 'done', {
      doneAt: at(day(-1)),
    }),
  ];
}

/** "YYYY-MM" of this month and of the month before: the two months that have sample data. */
export const sampleMonths = (today: string = todayIst()) => {
  const current = today.slice(0, 7);
  return { current, previous: addMonths(current, -1) };
};

/** Targets for this month and last month. Money is paise. */
export function demoStaffTargets(today: string = todayIst()): StaffTarget[] {
  const { current, previous } = sampleMonths(today);
  const row = (
    id: string,
    staff: PublicUser,
    month: string,
    metric: StaffTarget['metric'],
    target: number,
    actual: number,
    label: string | null = null,
  ): StaffTarget => ({
    id,
    staff,
    month,
    metric,
    label,
    target,
    actual,
    unit: metric === 'collections' ? 'paise' : 'count',
  });
  return [
    row('st-1', PRIYA, current, 'memberships_sold', 20, 11),
    row('st-2', PRIYA, current, 'collections', 25_000_000, 14_850_000),
    row('st-3', PRIYA, current, 'leads_converted', 8, 3),
    row('st-4', RAHUL, current, 'active_clients', 25, 27),
    row('st-5', RAHUL, current, 'custom', 40, 22, 'PT sessions delivered'),
    row('st-6', NEHA, current, 'active_clients', 20, 14),
    row('st-7', NEHA, current, 'custom', 12, 9, 'Pilates assessments'),
    row('st-8', AMIT, current, 'active_clients', 25, 18),
    row('st-9', SANA, current, 'custom', 30, 30, 'Nutrition check-ins'),
    // Last month, for the month switcher.
    row('st-10', PRIYA, previous, 'memberships_sold', 18, 19),
    row('st-11', PRIYA, previous, 'collections', 22_000_000, 20_400_000),
    row('st-12', RAHUL, previous, 'active_clients', 24, 24),
    row('st-13', NEHA, previous, 'active_clients', 18, 16),
    row('st-14', AMIT, previous, 'active_clients', 22, 21),
  ];
}

/** KPI targets: money in paise, rates as whole percent, check-ins per day. */
export function demoKpiTargets(today: string = todayIst()): KpiTargets[] {
  const { current, previous } = sampleMonths(today);
  return [
    {
      month: current,
      targets: {
        revenue: 60_000_000,
        new_members: 30,
        renewal_rate: 70,
        active_members: 220,
        avg_daily_checkins: 120,
        lead_conversion: null,
        collection_rate: 90,
      },
    },
    {
      month: previous,
      targets: {
        revenue: 55_000_000,
        new_members: 28,
        renewal_rate: 70,
        active_members: 210,
        avg_daily_checkins: 115,
        lead_conversion: 25,
        collection_rate: 90,
      },
    },
  ];
}
