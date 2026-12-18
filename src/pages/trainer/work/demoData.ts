// shortcut: sample data, no team API yet; replace when GET /me/work exists
// Everything on the trainer My work page comes from here and nowhere else. The sample trainer is Rahul;
// the page shows the rows as the signed-in trainer's own (staff and assignee are replaced on read).
import type { PublicUser } from '@contract';
import { addDays, todayIst } from '../../../lib/dates';
import type { MyWork } from '../../../preview/types/team';

const BOSS: PublicUser = { id: 'u-boss', firstName: 'Boss', role: 'owner' };
const PRIYA: PublicUser = { id: 'u-priya', firstName: 'Priya', role: 'admin' };
/** Stands for the signed-in trainer until the page puts them in. */
export const SAMPLE_TRAINER: PublicUser = { id: 'u-rahul', firstName: 'Rahul', role: 'trainer' };

export function demoMyWork(today: string = todayIst()): MyWork {
  const month = today.slice(0, 7);
  const day = (n: number) => addDays(today, n);
  const task = (
    n: number,
    title: string,
    note: string,
    status: MyWork['tasks'][number]['status'],
    createdBy: PublicUser,
    extra: Partial<MyWork['tasks'][number]> = {},
  ): MyWork['tasks'][number] => ({
    id: `work-task-${n}`,
    title,
    note,
    assignee: SAMPLE_TRAINER,
    createdBy,
    dueOn: null,
    status,
    doneAt: null,
    overdue: false,
    ...extra,
  });
  return {
    month,
    targets: [
      {
        id: 'work-target-1',
        staff: SAMPLE_TRAINER,
        month,
        metric: 'active_clients',
        label: null,
        target: 25,
        actual: 27,
        unit: 'count',
      },
      {
        id: 'work-target-2',
        staff: SAMPLE_TRAINER,
        month,
        metric: 'custom',
        label: 'PT sessions delivered',
        target: 40,
        actual: 22,
        unit: 'count',
      },
    ],
    tasks: [
      task(
        1,
        'Plan January HYROX bootcamp batch',
        'Draft the timings and a cap of 12.',
        'plan',
        BOSS,
        {
          dueOn: day(6),
        },
      ),
      task(
        2,
        "Update Kabir's workout plan",
        'Add two pulling days after his break.',
        'in_progress',
        PRIYA,
        {
          dueOn: day(0),
        },
      ),
      task(
        3,
        'Send the new batch timings to the front desk',
        'One message to Priya is enough.',
        'done',
        BOSS,
        {
          doneAt: `${day(-1)}T10:00:00.000Z`,
        },
      ),
    ],
  };
}
