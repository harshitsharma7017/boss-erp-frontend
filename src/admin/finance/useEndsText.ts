import { useTranslation } from 'react-i18next';

/** "23 days left", "Ends today" or "Ended 4 days ago", from the API's `daysLeft`. */
export function useEndsText() {
  const { t } = useTranslation();
  return (daysLeft: number) =>
    daysLeft === 0
      ? t('membership.endsToday')
      : daysLeft > 0
        ? t('membership.daysLeft', { count: daysLeft })
        : t('membership.daysAgo', { count: -daysLeft });
}
