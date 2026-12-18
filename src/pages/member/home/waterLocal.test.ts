import { afterEach, describe, expect, it } from 'vitest';
import { loadWater, toggleWater, waterKey } from './waterLocal';

afterEach(() => localStorage.clear());

describe('waterLocal', () => {
  it('keys by day, loads today only and drops other days', () => {
    localStorage.setItem(waterKey('2000-01-01'), '[1]');
    localStorage.setItem(waterKey('2000-01-02'), '[0,2]');
    expect(loadWater('2000-01-02', 4)).toEqual([true, false, true, false]);
    expect(localStorage.getItem(waterKey('2000-01-01'))).toBeNull();
  });

  it('starts empty when nothing or garbage is saved', () => {
    expect(loadWater('2000-01-02', 3)).toEqual([false, false, false]);
    localStorage.setItem(waterKey('2000-01-02'), 'not json');
    expect(loadWater('2000-01-02', 2)).toEqual([false, false]);
  });

  it('toggles a drop and saves the filled indexes', () => {
    const one = toggleWater('2000-01-02', [false, false, false], 1);
    expect(one).toEqual([false, true, false]);
    expect(localStorage.getItem(waterKey('2000-01-02'))).toBe('[1]');
    expect(toggleWater('2000-01-02', one, 1)).toEqual([false, false, false]);
    expect(localStorage.getItem(waterKey('2000-01-02'))).toBe('[]');
  });
});
