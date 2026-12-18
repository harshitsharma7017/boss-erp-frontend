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

/** "Dec 26" (short), "December 2026" (long) or just "Dec" (month) for a month "YYYY-MM". */
export function formatMonth(
  month: string,
  lang: string,
  style: 'short' | 'long' | 'month' = 'long',
): string {
  return new Intl.DateTimeFormat(lang === 'en' ? 'en-GB' : lang, {
    timeZone: 'UTC',
    month: style === 'long' ? 'long' : 'short',
    year: style === 'long' ? 'numeric' : style === 'short' ? '2-digit' : undefined,
  }).format(new Date(`${month}-01T00:00:00Z`));
}

/** The month before or after `month` ("2026-01" and -1 give "2025-12"). */
export function addMonths(month: string, n: number): string {
  const [y, m] = month.split('-').map(Number) as [number, number];
  const index = y * 12 + (m - 1) + n;
  return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, '0')}`;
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

/** "18:30" as a 12-hour clock label ("6:30 PM"). Display only. */
export const formatSlot = (slot: string, lang: string): string =>
  new Intl.DateTimeFormat(lang, {
    timeZone: 'UTC',
    hour: 'numeric',
    minute: '2-digit',
    hourCycle: 'h12',
  }).format(new Date(`1970-01-01T${slot}:00Z`));

/** "2 hours ago", "yesterday", then a short date. Display only. */
export function formatRelative(iso: string, lang: string, now: Date = new Date()): string {
  const diff = (new Date(iso).getTime() - now.getTime()) / 1000;
  const abs = Math.abs(diff);
  const rtf = new Intl.RelativeTimeFormat(lang, { numeric: 'auto' });
  if (abs < 45) return rtf.format(0, 'second');
  if (abs < 3600) return rtf.format(Math.round(diff / 60), 'minute');
  if (abs < 86_400) return rtf.format(Math.round(diff / 3600), 'hour');
  if (abs < 7 * 86_400) return rtf.format(Math.round(diff / 86_400), 'day');
  return new Intl.DateTimeFormat(lang, { day: 'numeric', month: 'short', timeZone: TZ }).format(
    new Date(iso),
  );
}

/** "today" or "tomorrow" relative to the server's IST today, else null (show the date). */
export function relativeDay(date: string, today: string): 'today' | 'tomorrow' | null {
  if (date === today) return 'today';
  if (date === addDays(today, 1)) return 'tomorrow';
  return null;
}
