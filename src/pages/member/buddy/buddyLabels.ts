import type { useTranslation } from 'react-i18next';
import type { BuddyReasonDto } from '@contract';
import { formatDate, formatSlot } from '../../../lib/dates';

type Translate = ReturnType<typeof useTranslation>['t'];

export const goalLabel = (t: Translate, goal: string) => t(`buddy.goal.${goal}`);
export const workoutLabel = (t: Translate, w: string) => t(`buddy.workout.${w}`);
export const levelLabel = (t: Translate, l: string) => t(`buddy.level.${l}`);

/** Reason text from i18n; the API's English `text` is not used in the UI. */
export function reasonLabel(t: Translate, r: BuddyReasonDto, lang: string): string {
  switch (r.code) {
    case 'same_slot':
    case 'adjacent_slot':
      return t(`buddy.reason.${r.code}`, { slot: formatSlot(r.slot ?? '00:00', lang) });
    case 'same_goal':
      return t('buddy.reason.same_goal', { goal: goalLabel(t, r.goal ?? '').toLowerCase() });
    case 'same_workout':
      return t('buddy.reason.same_workout', {
        workout: workoutLabel(t, r.workoutType ?? '').toLowerCase(),
      });
    default:
      return t(`buddy.reason.${r.code}`);
  }
}

/** "Fri 11 Dec, 6:30 PM" for a session. */
export const sessionWhen = (date: string, startTime: string, lang: string) =>
  `${formatDate(date, lang)}, ${formatSlot(startTime, lang)}`;
