import type { AttendanceSegment, BoardStatus } from '@contract';

/** Worst status first: a missed or late segment matters more than an on-time one. */
const ORDER: BoardStatus[] = ['missed', 'late', 'on_time', 'not_yet'];

/** One status for a trainer's day, chosen from the segment statuses the API returned. */
export const rowStatus = (segments: AttendanceSegment[]): BoardStatus =>
  ORDER.find((s) => segments.some((seg) => seg.status === s)) ?? 'not_yet';
