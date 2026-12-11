import type { TFunction } from 'i18next';
import type { Channel } from '@contract';
import { ApiError } from '../../../lib/api';

/** i18n label for a channel slug, falling back to the name the API sent. */
export const channelLabel = (t: TFunction, ch: Pick<Channel, 'slug' | 'name'>): string =>
  t(`feed.channel.${ch.slug}`, { defaultValue: ch.name });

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
