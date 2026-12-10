import type { AttendanceBoard, AttendanceSegment } from '@contract';
import { hmToMinutes, istMinutes } from '../../lib/dates';

// Display arithmetic on API fields only: statuses and lateMinutes are the server's decision.

type Row = AttendanceBoard['rows'][number];

export interface SegmentRow {
  key: string;
  trainerId: string;
  firstName: string;
  seg: AttendanceSegment | null;
  /** scannedAt minus the segment start, in minutes (negative = early). */
  variance: number | null;
}

export const varianceMinutes = (seg: AttendanceSegment): number | null =>
  seg.scannedAt ? istMinutes(new Date(seg.scannedAt)) - hmToMinutes(seg.start) : null;

export const formatVariance = (m: number): string => `${m < 0 ? '−' : '+'}${Math.abs(m)}m`;

const ORDER = { missed: 0, late: 1, not_yet: 2, on_time: 3 } as const;

/** One row per segment (or one "no shift" row), exceptions first. */
export function segmentRows(rows: Row[]): SegmentRow[] {
  const out = rows.flatMap((r): SegmentRow[] =>
    r.segments.length === 0
      ? [
          {
            key: `${r.trainerId}-none`,
            trainerId: r.trainerId,
            firstName: r.firstName,
            seg: null,
            variance: null,
          },
        ]
      : r.segments.map((seg) => ({
          key: `${r.trainerId}-${seg.segment}`,
          trainerId: r.trainerId,
          firstName: r.firstName,
          seg,
          variance: varianceMinutes(seg),
        })),
  );
  const rank = (x: SegmentRow) => (x.seg ? ORDER[x.seg.status] : 4);
  return out.sort((a, b) => rank(a) - rank(b));
}

export function counts(rows: Row[]) {
  const segs = rows.flatMap((r) => r.segments.map((s) => ({ name: r.firstName, s })));
  const by = (status: AttendanceSegment['status']) => segs.filter((x) => x.s.status === status);
  return {
    scheduled: segs.length,
    trainers: rows.filter((r) => r.segments.length > 0).length,
    onTime: by('on_time').length,
    checkedIn: by('on_time').length + by('late').length,
    late: by('late'),
    missed: by('missed'),
  };
}

/** Position on the axis as a percentage, clamped. */
export const pct = (hm: number, from: number, to: number): number =>
  Math.min(100, Math.max(0, ((hm - from) / (to - from)) * 100));
