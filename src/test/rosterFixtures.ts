import type { CoverCell, RosterEntryDto, RosterFlag, RosterWeek } from '@contract';

export const WEEK = '2026-12-07';
export const DATES = [
  '2026-12-07',
  '2026-12-08',
  '2026-12-09',
  '2026-12-10',
  '2026-12-11',
  '2026-12-12',
  '2026-12-13',
];

export const entry = (
  trainerId: string,
  date: string,
  shiftCode: RosterEntryDto['shiftCode'],
  segments: RosterEntryDto['segments'] = [],
): RosterEntryDto => ({
  id: `${trainerId}-${date}`,
  trainerId,
  date,
  shiftCode,
  segments,
  note: null,
  updatedAt: '2026-12-10T00:00:00.000Z',
});

const cover: CoverCell[] = DATES.flatMap((date) =>
  (['MORNING', 'EVENING'] as const).map((block) => ({
    date,
    block,
    required: date === '2026-12-13' ? 2 : 3,
    onFloor: 3,
    short: false,
  })),
);
const shortCell = cover.find((c) => c.date === '2026-12-08' && c.block === 'MORNING')!;
shortCell.onFloor = 2;
shortCell.short = true;

const split = [
  { start: '06:00', end: '10:00' },
  { start: '17:00', end: '21:00' },
];

/** Amit: 56 h over 48 and no Off. Neha: near the limit. Rahul has a gap on Tuesday. */
export const rosterWeek = (): RosterWeek => ({
  weekStart: WEEK,
  dates: DATES,
  timezone: 'Asia/Kolkata',
  trainers: [
    { trainerId: 'amit', firstName: 'Amit', active: true, minutes: 3360, nearLimit: false },
    { trainerId: 'neha', firstName: 'Neha', active: true, minutes: 2700, nearLimit: true },
    { trainerId: 'rahul', firstName: 'Rahul', active: true, minutes: 360, nearLimit: false },
  ],
  entries: [
    ...DATES.map((d) => entry('amit', d, 'SPLIT', split)),
    entry('neha', '2026-12-07', 'MORNING', [{ start: '06:00', end: '12:00' }]),
    entry('rahul', '2026-12-07', 'MORNING', [{ start: '06:00', end: '12:00' }]),
  ],
  cover,
  flags: [
    { type: 'SHORT_COVER', date: '2026-12-08', block: 'MORNING', required: 3, onFloor: 2 },
    { type: 'OVER_48', trainerId: 'amit', minutes: 3360 },
    { type: 'NO_WEEKLY_OFF', trainerId: 'amit' },
    { type: 'GAP', trainerId: 'rahul', date: '2026-12-08' },
  ] satisfies RosterFlag[],
});
