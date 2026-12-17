import type { TFunction } from 'i18next';
import { ApiError } from '../../lib/api';
import { formatInr } from '../../lib/money';

/** The API error code, when the error is an ApiError that has one. */
export const financeErrorCode = (err: unknown): string | undefined =>
  err instanceof ApiError ? err.code : undefined;

/** The API code mapped to `finance.errors.*`; anything unknown reads as the generic message. */
export function financeErrorMessage(t: TFunction, err: unknown, lang: string): string {
  const code = financeErrorCode(err);
  const key = `finance.errors.${code}`;
  if (!code || !t(key, { defaultValue: '' })) {
    if (err instanceof ApiError && err.status === 403) return t('finance.errors.forbidden');
    return t('finance.errors.generic');
  }
  const balance = err instanceof ApiError ? err.details?.balancePaise : undefined;
  return t(key, { balance: typeof balance === 'number' ? formatInr(balance, lang) : '' });
}
