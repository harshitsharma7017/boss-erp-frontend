import { useTranslation } from 'react-i18next';
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';
import { IconButton } from '../../components/ui/Button';
import { addDays, formatDay, weekRange } from '../../lib/dates';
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
      <IconButton
        icon={ChevronLeft}
        label={t('roster.prev')}
        onClick={() => onChange(addDays(weekStart, -7))}
      />
      <button
        type="button"
        className={styles.weekChip}
        onClick={() => onChange(null)}
        title={t('roster.thisWeek')}
        aria-label={`${t('roster.week', { date: formatDay(weekStart, i18n.language, 'long') })}. ${t('roster.thisWeek')}`}
      >
        <CalendarDays size={16} aria-hidden="true" />
        {weekRange(weekStart, i18n.language)}
      </button>
      <IconButton
        icon={ChevronRight}
        label={t('roster.next')}
        onClick={() => onChange(addDays(weekStart, 7))}
      />
    </div>
  );
}
