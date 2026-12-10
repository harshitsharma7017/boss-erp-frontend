import { useTranslation } from 'react-i18next';
import type { RosterFlag, RosterWeek } from '@contract';
import { formatDay, formatHours } from '../../lib/dates';

/** Plain-language text for a roster flag; `nameOf` resolves trainer ids to first names. */
export function useFlagText(nameOf: (trainerId: string) => string): (flag: RosterFlag) => string {
  const { t, i18n } = useTranslation();
  const day = (d: string) => formatDay(d, i18n.language);
  return (flag) => {
    switch (flag.type) {
      case 'SHORT_COVER':
        return t('roster.flags.SHORT_COVER', {
          day: day(flag.date),
          block: t(`roster.cover.${flag.block}`),
          required: flag.required,
          onFloor: flag.onFloor,
        });
      case 'OVER_48':
        return t('roster.flags.OVER_48', {
          name: nameOf(flag.trainerId),
          hours: formatHours(flag.minutes),
        });
      case 'NO_WEEKLY_OFF':
        return t('roster.flags.NO_WEEKLY_OFF', { name: nameOf(flag.trainerId) });
      case 'GAP':
        return t('roster.flags.GAP', { name: nameOf(flag.trainerId), day: day(flag.date) });
    }
  };
}

/** The day a flag is about, so the phone day view can show it before focusing. */
export const flagDate = (flag: RosterFlag, week: RosterWeek): string =>
  'date' in flag ? flag.date : week.dates[0]!;
