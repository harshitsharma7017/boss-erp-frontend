import type { TFunction } from 'i18next';
import { ApiError } from '../../../lib/api';

/** A user-facing message for an upload or post error. Never shows a server message or a file name. */
export function feedErrorMessage(t: TFunction, err: unknown): string {
  if (err instanceof ApiError) {
    const reason = err.details?.reason;
    if (err.code === 'unsupported_image' && typeof reason === 'string') {
      return t(`feed.reject.${reason}`, { defaultValue: t('feed.errors.notPhoto') });
    }
    if (err.code === 'feed_not_eligible') return t('feed.errors.feed_not_eligible');
    if (err.code) {
      const key = `feed.errors.${err.code}`;
      return t(key, { defaultValue: t('feed.errors.generic') });
    }
  }
  return t('feed.errors.generic');
}
