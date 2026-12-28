import { addDays, mondayOf } from '../../lib/dates';

const WEEKS = 12;

/** The 12 week columns (Monday first, Monday to Sunday down each) ending with the current week. */
export function heatmapDays(today: string): string[] {
  const start = addDays(mondayOf(today), -(WEEKS - 1) * 7);
  return Array.from({ length: WEEKS * 7 }, (_, i) => addDays(start, i));
}

/** Visits shown in the heatmap: visited days in its 12 columns, up to today (the profile stats use it too). */
export function heatmapVisits(today: string, dates: string[]): number {
  const visited = new Set(dates);
  return heatmapDays(today).filter((d) => d <= today && visited.has(d)).length;
}
