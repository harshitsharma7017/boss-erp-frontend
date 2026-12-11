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

/** "Sat 12 Dec": weekday, day and month, for a one-off session. */
export const formatDate = (date: string, lang: string): string =>
  new Intl.DateTimeFormat(lang === 'en' ? 'en-GB' : lang, {
    timeZone: 'UTC',
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  }).format(new Date(`${date}T00:00:00Z`));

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

/** "18:30" as a 12-hour clock label ("6:30 PM"). Display only. */
export const formatSlot = (slot: string, lang: string): string =>
  new Intl.DateTimeFormat(lang, {
    timeZone: 'UTC',
    hour: 'numeric',
    minute: '2-digit',
    hourCycle: 'h12',
  }).format(new Date(`1970-01-01T${slot}:00Z`));
