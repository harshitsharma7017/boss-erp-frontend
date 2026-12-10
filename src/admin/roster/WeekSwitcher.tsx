import { useTranslation } from 'react-i18next';
import { addDays, formatDay } from '../../lib/dates';
import styles from './Roster.module.css';

export function WeekSwitcher({
  weekStart,
  onChange,
}: {
  weekStart: string;
  onChange: (weekStart: string | null) => void;
}) {
  const { t, i18n } = useTranslation();
  return (
    <div className={styles.switcher} role="group" aria-label={t('roster.title')}>
      <button
        type="button"
        className={styles.button}
        onClick={() => onChange(addDays(weekStart, -7))}
      >
        {t('roster.prev')}
      </button>
      <button type="button" className={styles.button} onClick={() => onChange(null)}>
        {t('roster.thisWeek')}
      </button>
      <button
        type="button"
        className={styles.button}
        onClick={() => onChange(addDays(weekStart, 7))}
      >
        {t('roster.next')}
      </button>
      <span className={styles.weekLabel}>
        {t('roster.week', { date: formatDay(weekStart, i18n.language, 'long') })}
      </span>
    </div>
  );
}
