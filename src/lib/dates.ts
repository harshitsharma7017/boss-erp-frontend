import type { Segment } from '@contract';

// Date and time formatting only. Hours, cover and flags are calculated by the API.
const TZ = 'Asia/Kolkata';
const DAY_MS = 86_400_000;

/** Today as "YYYY-MM-DD" in Asia/Kolkata. */
export function todayIst(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

export const addDays = (date: string, n: number): string =>
  new Date(Date.parse(`${date}T00:00:00Z`) + n * DAY_MS).toISOString().slice(0, 10);

const weekday = (date: string) => new Date(`${date}T00:00:00Z`).getUTCDay();

/** Monday of the week containing `date`. */
export const mondayOf = (date: string): string => addDays(date, -((weekday(date) + 6) % 7));

export const thisWeekStart = (now: Date = new Date()): string => mondayOf(todayIst(now));

/** The Monday after today (default "apply from" date). */
export const nextMonday = (now: Date = new Date()): string => addDays(thisWeekStart(now), 7);

export const tomorrow = (now: Date = new Date()): string => addDays(todayIst(now), 1);

export function formatDay(date: string, lang: string, style: 'short' | 'long' = 'short'): string {
  return new Intl.DateTimeFormat(lang, {
    timeZone: 'UTC',
    weekday: style,
    day: 'numeric',
    month: style === 'long' ? 'long' : undefined,
  }).format(new Date(`${date}T00:00:00Z`));
}

/** "48", "48.5": minutes as hours for display. */
export const formatHours = (minutes: number): string =>
  String(Math.round((minutes / 60) * 100) / 100);

/** "06:00-10:00, 17:00-21:00" */
export const formatSegments = (segments: Segment[]): string =>
  segments.map((s) => `${s.start}–${s.end}`).join(', ');

/** "00:00", "00:30", ... "23:30" for the 30-minute time selects. */
export const TIME_OPTIONS: string[] = Array.from(
  { length: 48 },
  (_, i) => `${String(Math.floor(i / 2)).padStart(2, '0')}:${i % 2 ? '30' : '00'}`,
);

/** "06:05" for an ISO instant, in Asia/Kolkata. */
export const formatTime = (iso: string, lang: string): string =>
  new Intl.DateTimeFormat(lang, {
    timeZone: TZ,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(new Date(iso));

/** Minutes since midnight in Asia/Kolkata (for "is this segment still running" display checks). */
export function istMinutes(now: Date = new Date()): number {
  const [h, m] = new Intl.DateTimeFormat('en-GB', {
    timeZone: TZ,
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  })
    .format(now)
    .split(':')
    .map(Number);
  return h! * 60 + m!;
}

/** "HH:mm" to minutes since midnight. */
export const hmToMinutes = (hm: string): number =>
  Number(hm.slice(0, 2)) * 60 + Number(hm.slice(3, 5));

/** Weekday only ("Mon") for day headers. */
export const formatWeekday = (date: string, lang: string): string =>
  new Intl.DateTimeFormat(lang, { timeZone: 'UTC', weekday: 'short' }).format(
    new Date(`${date}T00:00:00Z`),
  );

/** "Dec 7 – Dec 13, 2026" */
export function weekRange(weekStart: string, lang: string): string {
  const fmt = (d: string, year: boolean) =>
    new Intl.DateTimeFormat(lang, {
      timeZone: 'UTC',
      day: 'numeric',
      month: 'short',
      year: year ? 'numeric' : undefined,
    }).format(new Date(`${d}T00:00:00Z`));
  return `${fmt(weekStart, false)} – ${fmt(addDays(weekStart, 6), true)}`;
}
