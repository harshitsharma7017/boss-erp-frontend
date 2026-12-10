import type { AttendanceBoard, RosterFlag, RosterWeek, BoardStatus } from '@contract';
import { hmToMinutes } from '../../lib/dates';

// Display grouping only. Statuses (on_time, late, missed, not_yet), cover `short` and flags all
// come from the API; this file counts and sorts them, it never decides a business rule.

export type Availability = 'onFloor' | 'upcoming' | 'unavailable';
export type StaffBadge = 'onFloor' | 'late' | 'notYet' | 'missed' | 'done' | 'off';

export interface StaffRow {
  trainerId: string;
  firstName: string;
  times: string;
  group: Availability;
  badge: StaffBadge;
  lateMinutes: number;
}

type Row = AttendanceBoard['rows'][number];
const checkedIn = (s: BoardStatus) => s === 'on_time' || s === 'late';

export function classify(row: Row, nowMin: number): StaffRow {
  const times = row.segments.map((s) => `${s.start}–${s.end}`).join(', ');
  const base = { trainerId: row.trainerId, firstName: row.firstName, times };
  const running = row.segments.find((s) => checkedIn(s.status) && hmToMinutes(s.end) > nowMin);
  if (running) {
    return {
      ...base,
      group: 'onFloor',
      badge: running.status === 'late' ? 'late' : 'onFloor',
      lateMinutes: running.lateMinutes,
    };
  }
  if (row.segments.some((s) => s.status === 'not_yet')) {
    return { ...base, group: 'upcoming', badge: 'notYet', lateMinutes: 0 };
  }
  if (row.segments.some((s) => s.status === 'missed')) {
    return { ...base, group: 'unavailable', badge: 'missed', lateMinutes: 0 };
  }
  return {
    ...base,
    group: 'unavailable',
    badge: row.segments.length ? 'done' : 'off',
    lateMinutes: 0,
  };
}

export const staffRows = (board: AttendanceBoard, nowMin: number): StaffRow[] =>
  board.rows.map((r) => classify(r, nowMin));

export interface AttendanceCounts {
  scheduled: number;
  checkedIn: number;
  late: number;
  missed: number;
  onFloor: number;
}

export function attendanceCounts(board: AttendanceBoard, nowMin: number): AttendanceCounts {
  const rows = staffRows(board, nowMin);
  return {
    scheduled: board.rows.filter((r) => r.segments.length > 0).length,
    checkedIn: board.rows.filter((r) => r.segments.some((s) => checkedIn(s.status))).length,
    late: board.rows.filter((r) => r.segments.some((s) => s.status === 'late')).length,
    missed: board.rows.filter((r) => r.segments.some((s) => s.status === 'missed')).length,
    onFloor: rows.filter((r) => r.group === 'onFloor').length,
  };
}

/** Covered share of cover blocks, counted from the API's `short` flag per cell. */
export function coverage(week: RosterWeek): { total: number; short: number; percent: number } {
  const total = week.cover.length;
  const short = week.cover.filter((c) => c.short).length;
  return { total, short, percent: total === 0 ? 100 : ((total - short) / total) * 100 };
}

export type AttentionKind =
  'missed' | 'shortCover' | 'over48' | 'request' | 'late' | 'noWeeklyOff' | 'gap';

export const ATTENTION_ORDER: AttentionKind[] = [
  'missed',
  'shortCover',
  'over48',
  'request',
  'late',
  'noWeeklyOff',
  'gap',
];

export const flagKind = (f: RosterFlag): AttentionKind =>
  f.type === 'SHORT_COVER'
    ? 'shortCover'
    : f.type === 'OVER_48'
      ? 'over48'
      : f.type === 'NO_WEEKLY_OFF'
        ? 'noWeeklyOff'
        : 'gap';
