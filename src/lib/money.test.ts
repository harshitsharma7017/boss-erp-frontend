import { describe, expect, it } from 'vitest';
import { MONEY_MAX_PAISE } from '@contract';
import { formatInr, formatInrCompact, parseRupees, rupeesText } from './money';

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

describe('formatInrCompact', () => {
  it('shortens for chart axes, with a minus sign for a loss', () => {
    expect(formatInrCompact(0, 'en')).toBe('₹0');
    expect(formatInrCompact(1200000, 'en')).toBe('₹12K');
    expect(formatInrCompact(15000000, 'en')).toBe('₹1.5L');
    expect(formatInrCompact(-300000, 'en')).toBe('-₹3K');
  });

  it('formats a negative full amount with a minus sign', () => {
    expect(formatInr(-7800000, 'en')).toBe('-₹78,000');
  });
});
