import type { BarCategory } from '../../components/charts/BarChart';
import { formatMonth } from '../../lib/dates';

/**
 * The axis of a monthly chart. It says "Jul"; the year goes under the first month and every January,
 * and "so far" under the current month.
 */
export function monthCategories(
  months: { month: string; partial: boolean }[],
  lang: string,
  soFar: string,
): BarCategory[] {
  return months.map((m, i) => ({
    key: m.month,
    label: formatMonth(m.month, lang, 'month'),
    title: `${formatMonth(m.month, lang)}${m.partial ? ` ${soFar}` : ''}`,
    ...(m.partial
      ? { note: soFar }
      : i === 0 || m.month.endsWith('-01')
        ? { note: m.month.slice(0, 4) }
        : {}),
  }));
}
