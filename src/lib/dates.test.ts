import { describe, expect, it } from 'vitest';
import {
  addDays,
  formatHours,
  mondayOf,
  nextMonday,
  thisWeekStart,
  todayIst,
  tomorrow,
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
