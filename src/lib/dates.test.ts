import { describe, expect, it } from 'vitest';
import {
  addDays,
  addMonths,
  formatMonth,
  formatHours,
  formatRelative,
  formatSlot,
  mondayOf,
  nextMonday,
  thisWeekStart,
  todayIst,
  tomorrow,
  relativeDay,
} from './dates';

describe('dates', () => {
  const thursday = new Date('2026-12-10T08:00:00Z');

  it('uses Asia/Kolkata for today and the week', () => {
    expect(todayIst(thursday)).toBe('2026-12-10');
    expect(todayIst(new Date('2026-12-13T20:00:00Z'))).toBe('2026-12-14');
    expect(thisWeekStart(thursday)).toBe('2026-12-07');
    expect(thisWeekStart(new Date('2026-12-13T20:00:00Z'))).toBe('2026-12-14');
  });

  it('computes neighbours', () => {
    expect(addDays('2026-12-28', 7)).toBe('2027-01-04');
    expect(mondayOf('2026-12-13')).toBe('2026-12-07');
    expect(nextMonday(thursday)).toBe('2026-12-14');
    expect(tomorrow(thursday)).toBe('2026-12-11');
  });

  it('formats minutes as hours', () => {
    expect(formatHours(3360)).toBe('56');
    expect(formatHours(2910)).toBe('48.5');
  });
});

describe('formatSlot', () => {
  it('shows a 12-hour label', () => {
    expect(formatSlot('18:30', 'en')).toMatch(/^6:30\s?PM$/i);
    expect(formatSlot('05:00', 'en')).toMatch(/^5:00\s?AM$/i);
    expect(formatSlot('12:00', 'en')).toMatch(/^12:00\s?PM$/i);
  });
});

describe('formatRelative', () => {
  const now = new Date('2026-12-11T10:00:00Z');
  it('speaks in seconds, minutes, hours, days, then a date', () => {
    expect(formatRelative('2026-12-11T09:59:50Z', 'en', now)).toBe('now');
    expect(formatRelative('2026-12-11T09:55:00Z', 'en', now)).toBe('5 minutes ago');
    expect(formatRelative('2026-12-11T07:00:00Z', 'en', now)).toBe('3 hours ago');
    expect(formatRelative('2026-12-10T09:00:00Z', 'en', now)).toBe('yesterday');
    expect(formatRelative('2026-12-01T09:00:00Z', 'en', now)).toMatch(/Dec/);
  });
});

describe('relativeDay', () => {
  it('names today and tomorrow from the server date, else null', () => {
    expect(relativeDay('2026-12-14', '2026-12-14')).toBe('today');
    expect(relativeDay('2026-12-15', '2026-12-14')).toBe('tomorrow');
    expect(relativeDay('2026-12-16', '2026-12-14')).toBeNull();
    expect(relativeDay('2027-01-01', '2026-12-31')).toBe('tomorrow');
  });
});

describe('months', () => {
  it('formats a month in short and long form', () => {
    expect(formatMonth('2026-12', 'en', 'short')).toBe('Dec 26');
    expect(formatMonth('2026-12', 'en')).toBe('December 2026');
    expect(formatMonth('2026-12', 'en', 'month')).toBe('Dec');
    expect(formatMonth('2026-12', 'hi')).toContain('2026');
  });

  it('steps across year ends', () => {
    expect(addMonths('2026-01', -1)).toBe('2025-12');
    expect(addMonths('2026-12', 1)).toBe('2027-01');
    expect(addMonths('2026-12', -23)).toBe('2025-01');
    expect(addMonths('2026-12', 0)).toBe('2026-12');
  });
});
