import type { Segment } from '@contract';

const mins = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
const hm = (m: number) => `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m`;

/** "6h 00m", or "8h 00m (4+4)" for two segments. Display arithmetic only. */
export function durationText(segments: Segment[]): string {
  const parts = segments.map((s) => Math.max(0, mins(s.end) - mins(s.start)));
  const total = parts.reduce((n, x) => n + x, 0);
  return parts.length > 1 ? `${hm(total)} (${parts.map((p) => p / 60).join('+')})` : hm(total);
}
