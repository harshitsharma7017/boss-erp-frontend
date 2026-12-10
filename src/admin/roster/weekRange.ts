import { addDays } from '../../lib/dates';

/** "Dec 7 – Dec 13, 2026" for the week starting on `weekStart`. */
export function weekRange(weekStart: string, lang: string): string {
  const fmt = (d: string, withYear: boolean) =>
    new Intl.DateTimeFormat(lang, {
      timeZone: 'UTC',
      day: 'numeric',
      month: 'short',
      year: withYear ? 'numeric' : undefined,
    }).format(new Date(`${d}T00:00:00Z`));
  return `${fmt(weekStart, false)} – ${fmt(addDays(weekStart, 6), true)}`;
}
