import { MONEY_MAX_PAISE } from '@contract';

// Display and input only. The API owns every amount (integer paise); this never does business maths.

/** "₹1,500" for whole rupees and "₹1,500.50" otherwise, grouped the Indian way ("₹1,20,000"). */
export function formatInr(paise: number, lang: string): string {
  const whole = paise % 100 === 0;
  return new Intl.NumberFormat(lang === 'hi' ? 'hi-IN' : 'en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(paise / 100);
}

/**
 * Rupees typed by a person to paise: "1500", "1,500", "₹1500.5" and "1500.50" are fine; more than two
 * decimals, a minus sign, letters, an empty string and anything above the contract maximum give null.
 */
export function parseRupees(input: string): number | null {
  const text = input.replace(/[₹,\s]/g, '');
  const match = /^(\d{1,10})(?:\.(\d{1,2}))?$/.exec(text);
  if (!match) return null;
  const paise = Number(match[1]) * 100 + Number((match[2] ?? '').padEnd(2, '0'));
  return paise <= MONEY_MAX_PAISE ? paise : null;
}

/** Paise as the text of an amount field: "1500" or "1500.50". */
export const rupeesText = (paise: number): string =>
  paise % 100 === 0 ? String(paise / 100) : (paise / 100).toFixed(2);

export type AxisUnit = 'rupee' | 'thousand' | 'lakh' | 'crore';

const UNIT_PAISE: Record<AxisUnit, number> = {
  rupee: 100,
  thousand: 100_000,
  lakh: 10_000_000,
  crore: 1_000_000_000,
};
const UNIT_SUFFIX: Record<'en' | 'hi', Record<AxisUnit, string>> = {
  en: { rupee: '', thousand: 'K', lakh: 'L', crore: 'Cr' },
  hi: { rupee: '', thousand: ' हज़ार', lakh: ' लाख', crore: ' करोड़' },
};

/**
 * One unit for a whole chart axis, from its largest value: crore from ₹1 Cr, lakh from ₹1 L, thousands
 * from ₹1,000, plain rupees below that.
 */
export function axisUnitFor(maxAbsPaise: number): AxisUnit {
  const m = Math.abs(maxAbsPaise);
  if (m >= UNIT_PAISE.crore) return 'crore';
  if (m >= UNIT_PAISE.lakh) return 'lakh';
  if (m >= UNIT_PAISE.thousand) return 'thousand';
  return 'rupee';
}

/**
 * A chart tick or label in the unit of `axisMaxPaise`: "₹0.5L", "₹1.5L" on one axis, never "₹50K"
 * beside "₹1L". A negative value keeps its minus sign. Display only.
 */
export function formatInrAxis(paise: number, axisMaxPaise: number, lang: string): string {
  const unit = axisUnitFor(axisMaxPaise);
  const key = lang === 'hi' ? 'hi' : 'en';
  const number = new Intl.NumberFormat(key === 'hi' ? 'hi-IN' : 'en-IN', {
    maximumFractionDigits: 2,
  }).format(Math.abs(paise) / UNIT_PAISE[unit]);
  return `${paise < 0 ? '-' : ''}₹${number}${paise === 0 ? '' : UNIT_SUFFIX[key][unit]}`;
}

/** A share between 0 and 1 as a whole percent, in Latin digits like every other figure ("33%"). */
export function formatPercent(rate: number, lang: string): string {
  return new Intl.NumberFormat(lang === 'hi' ? 'hi-IN-u-nu-latn' : 'en-IN', {
    style: 'percent',
    maximumFractionDigits: 0,
  }).format(rate);
}
