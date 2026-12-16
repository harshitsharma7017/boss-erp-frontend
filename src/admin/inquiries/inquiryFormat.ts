import { formatDate, todayIst } from '../../lib/dates';

/** An ISO instant as an Asia/Kolkata calendar date, formatted for display ("Sat 12 Dec"). */
export const formatInstantDay = (iso: string, lang: string): string =>
  formatDate(todayIst(new Date(iso)), lang);

/** "+919876543210" to the 10 digits the field holds. */
export const phoneDigits = (e164: string | null): string => (e164 ?? '').replace(/^\+91/, '');
