import type { TFunction } from 'i18next';
import type { AttendanceSegment, BoardStatus } from '@contract';

/** Worst status first: a missed or late segment matters more than an on-time one. */
const ORDER: BoardStatus[] = ['missed', 'late', 'on_time', 'not_yet'];

/** One status for a trainer's day, chosen from the segment statuses the API returned. */
export const rowStatus = (segments: AttendanceSegment[]): BoardStatus =>
  ORDER.find((s) => segments.some((seg) => seg.status === s)) ?? 'not_yet';

/** "8 min late", or "6 h 35 min late" from 60 minutes up. */
export const lateByText = (t: TFunction, minutes: number): string =>
  minutes >= 60
    ? t('attendance.lateByHours', { hours: Math.floor(minutes / 60), minutes: minutes % 60 })
    : t('attendance.lateBy', { count: minutes });
