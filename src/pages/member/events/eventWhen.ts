import { useTranslation } from 'react-i18next';
import type { GymEvent } from '@contract';
import { formatDate, formatSlot, relativeDay } from '../../../lib/dates';

/** "Tomorrow, 6:00 AM – 7:00 AM", using the server's IST today. */
export function useEventWhen() {
  const { t, i18n } = useTranslation();
  return (e: Pick<GymEvent, 'date' | 'startTime' | 'endTime'>, today: string) => {
    const rel = relativeDay(e.date, today);
    return t('events.when', {
      day: rel ? t(`events.${rel}`) : formatDate(e.date, i18n.language),
      start: formatSlot(e.startTime, i18n.language),
      end: formatSlot(e.endTime, i18n.language),
    });
  };
}
