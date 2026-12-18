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

/** "₹12K", "₹1.5L", "-₹3K": the short form for chart axes (display only). */
export function formatInrCompact(paise: number, lang: string): string {
  return new Intl.NumberFormat(lang === 'hi' ? 'hi-IN' : 'en-IN', {
    style: 'currency',
    currency: 'INR',
    notation: 'compact',
    maximumFractionDigits: 1,
  }).format(paise / 100);
}
