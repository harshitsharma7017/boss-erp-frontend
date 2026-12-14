import { useTranslation } from 'react-i18next';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { addDays, formatDate } from '../../../lib/dates';
import styles from './Diet.module.css';

/** How far back the diary can be viewed (the retention of meal entries, in days). */
export const VIEW_BACK_DAYS = 395;

/** Previous day, the day's name (opens the date picker) and next day. Next is off on today. */
export function DateSwitcher({
  date,
  today,
  onChange,
}: {
  date: string;
  today: string;
  onChange: (date: string) => void;
}) {
  const { t, i18n } = useTranslation();
  const min = addDays(today, -VIEW_BACK_DAYS);
  const name =
    date === today
      ? t('diet.date.today')
      : date === addDays(today, -1)
        ? t('diet.date.yesterday')
        : formatDate(date, i18n.language);
  const go = (d: string) => d >= min && d <= today && onChange(d);
  return (
    <div className={styles.switcher} role="group" aria-label={t('diet.date.label')}>
      <button
        type="button"
        className={styles.switchBtn}
        aria-label={t('diet.date.prev')}
        disabled={date <= min}
        onClick={() => go(addDays(date, -1))}
      >
        <ChevronLeft size={20} aria-hidden="true" />
      </button>
      <div className={styles.switchDay}>
        <span className={styles.switchName} aria-hidden="true">
          {name}
        </span>
        <input
          type="date"
          className={styles.dateInput}
          aria-label={t('diet.date.pick')}
          value={date}
          min={min}
          max={today}
          onClick={(e) => {
            try {
              e.currentTarget.showPicker();
            } catch {
              // No picker API (or not allowed here): the field still works by keyboard.
            }
          }}
          onChange={(e) => e.target.value && go(e.target.value)}
        />
      </div>
      <button
        type="button"
        className={styles.switchBtn}
        aria-label={t('diet.date.next')}
        disabled={date >= today}
        onClick={() => go(addDays(date, 1))}
      >
        <ChevronRight size={20} aria-hidden="true" />
      </button>
    </div>
  );
}
