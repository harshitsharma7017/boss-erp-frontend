import { ApiError } from '../../../lib/api';

const KNOWN = new Set([
  'not_food',
  'unreadable',
  'diet_ai_unavailable',
  'diet_ai_not_eligible',
  'diet_consent_required',
  'diet_ai_daily_limit',
  'diet_ai_busy',
  'ai_timeout',
  'ai_failed',
  'date_not_allowed',
  'meal_locked',
  'meal_not_found',
  'unsupported_image',
  'file_too_large',
  'image_too_small',
  'image_too_large',
  'rate_limited',
]);

/** The i18n key for an error from the diet endpoints. Anything unknown is "generic". */
export function dietErrorKey(e: unknown): string {
  if (e instanceof ApiError) {
    if (e.status === 0 || e.code === 'network') return 'diet.errors.network';
    if (e.code && KNOWN.has(e.code)) return `diet.errors.${e.code}`;
    if (e.status === 429) return 'diet.errors.rate_limited';
    return 'diet.errors.generic';
  }
  if (e instanceof TypeError) return 'diet.errors.network'; // fetch fails with a TypeError offline
  return 'diet.errors.generic';
}

/** Errors a retry can fix, as opposed to ones that need a different photo or a different day. */
export const dietErrorRetryable = (e: unknown): boolean =>
  !(
    e instanceof ApiError &&
    e.code !== undefined &&
    [
      'not_food',
      'unreadable',
      'diet_ai_not_eligible',
      'diet_ai_daily_limit',
      'diet_consent_required',
      'unsupported_image',
      'image_too_small',
      'image_too_large',
      'file_too_large',
      'date_not_allowed',
    ].includes(e.code)
  );
