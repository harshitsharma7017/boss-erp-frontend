// A small in-memory team API for page tests (tasks, staff targets, KPI targets, own work, KPI tiles).
// It keeps what the server stores and answers in the contract's shapes; business rules beyond that
// (who may assign to whom, metric per role) are the server's, so tests of them use an explicit refusal.
import type {
  KpiKey,
  KpiTargets,
  Kpis,
  PublicUser,
  StaffTarget,
  Task,
  TaskStatus,
  UserListItem,
} from '@contract';
import { addDays, addMonths, todayIst } from '../lib/dates';
import type { FakeApi } from '../preview/testing';

const person = (id: string, firstName: string, role: PublicUser['role']): PublicUser => ({
  id,
  firstName,
  role,
});
export const BOSS = person('u-boss', 'Boss', 'owner');
export const PRIYA = person('u-priya', 'Priya', 'admin');
export const RAHUL = person('u-rahul', 'Rahul', 'trainer');
export const NEHA = person('u-neha', 'Neha', 'trainer');
export const AMIT = person('u-amit', 'Amit', 'trainer');
export const SANA = person('u-sana', 'Sana', 'trainer');
export const VIKRAM = person('u-vikram', 'Vikram', 'trainer');
const STAFF = [BOSS, PRIYA, RAHUL, NEHA, AMIT, SANA, VIKRAM];

const listItem = (p: PublicUser): UserListItem => ({
  ...p,
  email: `${p.firstName.toLowerCase()}@boss.local`,
  phone: null,
  status: 'active',
  mustChangePassword: false,
  createdAt: '2026-01-01T00:00:00.000Z',
  memberDetails: null,
});

const at = (date: string) => `${date}T10:00:00.000Z`;

export function teamTasks(today = todayIst()): Task[] {
  const day = (n: number) => addDays(today, n);
  const task = (
    n: number,
    title: string,
    note: string,
    assignee: PublicUser,
    status: TaskStatus,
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
      { dueOn: day(0) },
    ),
    task(
      2,
      'Renewal calls: Aarav and Meera',
      'Both end next week. Offer the 3 month plan.',
      PRIYA,
      'plan',
      { dueOn: day(1) },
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
      { dueOn: day(6) },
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

export function teamTargets(today = todayIst()): StaffTarget[] {
  const current = today.slice(0, 7);
  const previous = addMonths(current, -1);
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
    row('st-10', PRIYA, previous, 'memberships_sold', 18, 19),
    row('st-11', PRIYA, previous, 'collections', 22_000_000, 20_400_000),
    row('st-12', RAHUL, previous, 'active_clients', 24, 24),
    row('st-13', NEHA, previous, 'active_clients', 18, 16),
    row('st-14', AMIT, previous, 'active_clients', 22, 21),
  ];
}

export function teamKpiTargets(today = todayIst()): KpiTargets[] {
  const current = today.slice(0, 7);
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
      month: addMonths(current, -1),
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

/** The seven tiles of this month: 58% gone, three on track, three behind, lead conversion without a target. */
export function teamKpis(today = todayIst()): Kpis {
  const tile = (
    kpi: KpiKey,
    actual: number | null,
    target: number | null,
    unit: Kpis['tiles'][number]['unit'],
    status: Kpis['tiles'][number]['status'],
  ) => ({ kpi, actual, target, unit, status, elapsedFraction: 0.58 });
  return {
    month: today.slice(0, 7),
    tiles: [
      tile('revenue', 36_240_000, 60_000_000, 'paise', 'on_track'),
      tile('new_members', 14, 30, 'count', 'behind'),
      tile('renewal_rate', 64, 70, 'percent', 'behind'),
      tile('active_members', 231, 220, 'count', 'on_track'),
      tile('avg_daily_checkins', 126.4, 120, 'per_day', 'on_track'),
      tile('lead_conversion', 22.5, null, 'percent', 'no_target'),
      tile('collection_rate', 84, 90, 'percent', 'behind'),
    ],
  };
}

/**
 * The fake. `viewerId` is the signed-in person (own work). `refuse` makes the next write to a path
 * prefix answer with the given status and message, for the error branch.
 */
export function teamApi(viewerId = BOSS.id) {
  const state = {
    tasks: teamTasks(),
    targets: teamTargets(),
    kpi: teamKpiTargets(),
    refuse: null as null | { prefix: string; status: number; message: string },
  };
  const who = (id: string) => STAFF.find((p) => p.id === id)!;
  let n = 0;

  const api: FakeApi = (method, url, body) => {
    const [path, query = ''] = url.split('?');
    const params = new URLSearchParams(query);
    const b = (body ?? {}) as Record<string, unknown>;
    if (method !== 'GET' && state.refuse && path!.startsWith(state.refuse.prefix)) {
      const { status, message } = state.refuse;
      state.refuse = null;
      return { status, body: { error: { message, code: 'refused' } } };
    }
    if (method === 'GET' && path === '/users') return { body: { users: STAFF.map(listItem) } };
    if (method === 'GET' && path === '/admin/analytics/kpis') return { body: teamKpis() };

    if (path === '/admin/tasks') {
      if (method === 'GET') return { body: { tasks: state.tasks } };
      const task: Task = {
        id: `task-new-${++n}`,
        title: String(b.title),
        note: String(b.note ?? ''),
        assignee: who(String(b.assigneeId)),
        createdBy: who(viewerId),
        dueOn: (b.dueOn as string | null) ?? null,
        status: 'plan',
        doneAt: null,
        overdue: false,
      };
      state.tasks = [task, ...state.tasks];
      return { status: 201, body: { task } };
    }
    const own = /^\/staff\/me\/tasks\/([^/]+)\/status$/.exec(path!);
    const taskId = /^\/admin\/tasks\/([^/]+)$/.exec(path!)?.[1] ?? own?.[1];
    if (taskId) {
      if (method === 'DELETE') {
        state.tasks = state.tasks.filter((x) => x.id !== taskId);
        return { status: 204 };
      }
      let task = state.tasks.find((x) => x.id === taskId)!;
      task = {
        ...task,
        ...(b.title !== undefined ? { title: String(b.title) } : {}),
        ...(b.note !== undefined ? { note: String(b.note) } : {}),
        ...(b.assigneeId !== undefined ? { assignee: who(String(b.assigneeId)) } : {}),
        ...(b.dueOn !== undefined ? { dueOn: b.dueOn as string | null } : {}),
        ...(b.status !== undefined
          ? {
              status: b.status as TaskStatus,
              doneAt: b.status === 'done' ? new Date().toISOString() : null,
            }
          : {}),
      };
      state.tasks = state.tasks.map((x) => (x.id === taskId ? task : x));
      return { body: { task } };
    }

    if (path === '/admin/staff-targets') {
      if (method === 'GET') {
        return { body: { targets: state.targets.filter((x) => x.month === params.get('month')) } };
      }
      const key = (x: StaffTarget) => `${x.staff.id}|${x.month}|${x.metric}|${x.label ?? ''}`;
      const target: StaffTarget = {
        id: `st-new-${++n}`,
        staff: who(String(b.staffId)),
        month: String(b.month),
        metric: b.metric as StaffTarget['metric'],
        label: (b.label as string | null) ?? null,
        target: Number(b.target),
        actual: 0,
        unit: b.metric === 'collections' ? 'paise' : 'count',
      };
      const old = state.targets.find((x) => key(x) === key(target));
      const saved = old ? { ...old, target: target.target } : target;
      state.targets = old
        ? state.targets.map((x) => (x.id === old.id ? saved : x))
        : [...state.targets, saved];
      return { body: { target: saved } };
    }
    const targetId = /^\/admin\/staff-targets\/([^/]+)$/.exec(path!)?.[1];
    if (targetId && method === 'DELETE') {
      state.targets = state.targets.filter((x) => x.id !== targetId);
      return { status: 204 };
    }
    const progressId = /^\/staff\/me\/targets\/([^/]+)\/progress$/.exec(path!)?.[1];
    if (progressId) {
      const target = {
        ...state.targets.find((x) => x.id === progressId)!,
        actual: Number(b.manualProgress),
      };
      state.targets = state.targets.map((x) => (x.id === progressId ? target : x));
      return { body: { target } };
    }
    if (method === 'GET' && path === '/staff/me/work') {
      const month = todayIst().slice(0, 7);
      return {
        body: {
          month,
          targets: state.targets.filter((x) => x.staff.id === viewerId && x.month === month),
          tasks: state.tasks.filter((x) => x.assignee.id === viewerId),
        },
      };
    }

    if (path === '/admin/kpi-targets') {
      if (method === 'GET') {
        const month = params.get('month')!;
        return { body: state.kpi.find((k) => k.month === month) ?? { month, targets: {} } };
      }
      const next = b as unknown as KpiTargets;
      const prev = state.kpi.find((k) => k.month === next.month);
      const merged = { month: next.month, targets: { ...prev?.targets, ...next.targets } };
      state.kpi = [...state.kpi.filter((k) => k.month !== next.month), merged];
      return { body: merged };
    }
    return undefined;
  };
  return { api, state };
}
