import { describe, expect, it } from 'vitest';
import { MONEY_MAX_PAISE } from '@contract';
import {
  formatInr,
  formatPercent,
  axisUnitFor,
  formatInrAxis,
  parseRupees,
  rupeesText,
} from './money';

describe('formatInr', () => {
  it('groups the Indian way and drops .00', () => {
    expect(formatInr(150000, 'en')).toBe('₹1,500');
    expect(formatInr(12000000, 'en')).toBe('₹1,20,000');
    expect(formatInr(0, 'en')).toBe('₹0');
  });

  it('keeps two decimals when there are paise', () => {
    expect(formatInr(150050, 'en')).toBe('₹1,500.50');
    expect(formatInr(5, 'en')).toBe('₹0.05');
  });

  it('formats in Hindi with the same grouping', () => {
    expect(formatInr(12000000, 'hi')).toContain('1,20,000');
  });
});

describe('parseRupees', () => {
  it('reads whole rupees, decimals, commas and the rupee sign', () => {
    expect(parseRupees('1500')).toBe(150000);
    expect(parseRupees('1,500')).toBe(150000);
    expect(parseRupees('₹1500.5')).toBe(150050);
    expect(parseRupees(' 1500.05 ')).toBe(150005);
    expect(parseRupees('0')).toBe(0);
  });

  it('rejects empty, negative, letters and more than two decimals', () => {
    for (const bad of ['', ' ', '-5', 'abc', '12.345', '1.', '.5', '1e3']) {
      expect(parseRupees(bad), bad).toBeNull();
    }
  });

  it('accepts the maximum and rejects one paisa more', () => {
    expect(parseRupees(String(MONEY_MAX_PAISE / 100))).toBe(MONEY_MAX_PAISE);
    expect(parseRupees(`${MONEY_MAX_PAISE / 100}.01`)).toBeNull();
  });
});

describe('rupeesText', () => {
  it('round-trips through parseRupees', () => {
    for (const paise of [0, 100, 150050, 12000000, 5]) {
      expect(parseRupees(rupeesText(paise))).toBe(paise);
    }
  });
});

describe('axisUnitFor', () => {
  it('switches unit at ₹1,000, ₹1 lakh and ₹1 crore, and uses the larger of a loss or a gain', () => {
    expect(axisUnitFor(0)).toBe('rupee');
    expect(axisUnitFor(99_999)).toBe('rupee'); // ₹999.99
    expect(axisUnitFor(100_000)).toBe('thousand'); // ₹1,000
    expect(axisUnitFor(9_999_999)).toBe('thousand'); // just under ₹1 lakh
    expect(axisUnitFor(10_000_000)).toBe('lakh');
    expect(axisUnitFor(999_999_999)).toBe('lakh');
    expect(axisUnitFor(1_000_000_000)).toBe('crore');
    expect(axisUnitFor(-10_000_000)).toBe('lakh');
  });
});

describe('formatInrAxis', () => {
  it('uses one unit for the whole axis, chosen from its top value', () => {
    const top = 15_000_000; // ₹1.5L
    const ticks = [0, 5_000_000, 10_000_000, 15_000_000].map((p) => formatInrAxis(p, top, 'en'));
    expect(ticks).toEqual(['₹0', '₹0.5L', '₹1L', '₹1.5L']);
    expect([-5_000_000, -10_000_000].map((p) => formatInrAxis(p, top, 'en'))).toEqual([
      '-₹0.5L',
      '-₹1L',
    ]);
  });

  it('counts in thousands below a lakh, and in rupees below a thousand', () => {
    const top = 2_500_000; // ₹25,000
    expect([0, 500_000, 2_500_000].map((p) => formatInrAxis(p, top, 'en'))).toEqual([
      '₹0',
      '₹5K',
      '₹25K',
    ]);
    expect(formatInrAxis(25_000, 50_000, 'en')).toBe('₹250');
    expect(formatInrAxis(1_250_000, 2_500_000, 'en')).toBe('₹12.5K');
  });

  it('counts in crore from ₹1 crore', () => {
    expect(formatInrAxis(1_000_000_000, 2_500_000_000, 'en')).toBe('₹1Cr');
    expect(formatInrAxis(2_500_000_000, 2_500_000_000, 'en')).toBe('₹2.5Cr');
  });

  it('lets a printed value use its own unit', () => {
    expect(formatInrAxis(6_650_000, 6_650_000, 'en')).toBe('₹66.5K');
    expect(formatInrAxis(-6_650_000, 6_650_000, 'en')).toBe('-₹66.5K');
  });

  it('writes the unit in Hindi', () => {
    expect(formatInrAxis(15_000_000, 15_000_000, 'hi')).toBe('₹1.5 लाख');
    expect(formatInrAxis(5_000_000, 15_000_000, 'hi')).toBe('₹0.5 लाख');
  });
});

describe('formatPercent', () => {
  it('rounds to a whole percent', () => {
    expect(formatPercent(0.5, 'en')).toBe('50%');
    expect(formatPercent(1 / 3, 'en')).toBe('33%');
    expect(formatPercent(0, 'en')).toBe('0%');
    expect(formatPercent(1, 'hi')).toMatch(/^100\s?%$/);
  });
});
