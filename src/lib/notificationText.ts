import type { useTranslation } from 'react-i18next';
import type { NotificationDto } from '@contract';
import { formatDay, formatSegments } from './dates';

type Translate = ReturnType<typeof useTranslation>['t'];

/** The in-app text is rendered from i18n by event type; the server only sends the data. */
export function renderNotificationText(n: NotificationDto, t: Translate, lang: string): string {
  if (n.type === 'shift_changed') {
    const p = n.payload;
    const day = formatDay(p.date, lang, 'long');
    if (p.cause === 'shift_type') {
      return t('notifications.shift_type', { shift: t(`shift.${p.shiftCode ?? 'CUSTOM'}`), day });
    }
    if (p.shiftCode === null) return t('notifications.shift_cleared', { day });
    const times = p.segments.length > 0 ? ` ${formatSegments(p.segments)}` : '';
    return t('notifications.shift_changed', { day, shift: `${t(`shift.${p.shiftCode}`)}${times}` });
  }
  if (n.type === 'request_approved' || n.type === 'request_declined') {
    const p = n.payload;
    const base = t(`notifications.${n.type}`, {
      type: t(`requests.types.${p.requestType}`).toLowerCase(),
      day: formatDay(p.date, lang, 'long'),
    });
    return p.note ? `${base} ${t('notifications.withNote', { note: p.note })}` : base;
  }
  return t('notifications.other');
}
