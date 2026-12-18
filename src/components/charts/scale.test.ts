import { describe, expect, it } from 'vitest';
import { niceScale } from './scale';

describe('niceScale', () => {
  it('always includes zero and rounds up to clean steps', () => {
    const s = niceScale([5_000_000, 6_000_000]);
    expect(s.min).toBe(0);
    expect(s.max).toBeGreaterThanOrEqual(6_000_000);
    expect(s.ticks[0]).toBe(0);
    expect(s.ticks.every((t) => t % s.step === 0)).toBe(true);
  });

  it('gives a loss room below the baseline (all values negative)', () => {
    const s = niceScale([-7_800_000, -6_000_000, -9_100_000]);
    expect(s.max).toBe(0);
    expect(s.min).toBeLessThanOrEqual(-9_100_000);
    expect(s.ticks).toContain(0);
    expect(s.ticks.length).toBeLessThanOrEqual(8);
  });

  it('spans both sides when profit and loss mix', () => {
    const s = niceScale([2_500_000, -1_000_000]);
    expect(s.min).toBeLessThan(0);
    expect(s.max).toBeGreaterThan(2_000_000);
    expect(s.ticks).toContain(0);
  });

  it('draws an empty chart on a usable axis', () => {
    const s = niceScale([0, 0, 0]);
    expect(s.min).toBe(0);
    expect(s.max).toBeGreaterThan(0);
    expect(s.ticks.length).toBeGreaterThan(1);
  });

  it('never goes below one rupee a step', () => {
    expect(niceScale([100]).step).toBeGreaterThanOrEqual(100);
  });

  it('keeps a count axis on whole numbers (minStep 1)', () => {
    expect(niceScale([0, 1], 4, 1).ticks).toEqual([0, 1]);
    expect(niceScale([3, 1], 4, 1).ticks).toEqual([0, 1, 2, 3]);
    for (const max of [1, 2, 3, 5, 7, 9, 12, 25, 40, 130]) {
      const s = niceScale([max, 0], 4, 1);
      expect(s.ticks.every(Number.isInteger), String(max)).toBe(true);
      expect(s.max).toBeGreaterThanOrEqual(max);
      expect(s.ticks.length).toBeLessThanOrEqual(8);
    }
  });
});
