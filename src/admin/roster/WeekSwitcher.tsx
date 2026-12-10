import { CalendarCheck, ChevronLeft, ChevronRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button, IconButton } from '../../components/ui/ui';
import { addDays } from '../../lib/dates';
import { weekRange } from './weekRange';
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
      <div className={styles.range}>
        <IconButton
          icon={ChevronLeft}
          label={t('roster.prev')}
          onClick={() => onChange(addDays(weekStart, -7))}
        />
        <span className={`${styles.weekLabel} mono`} aria-live="polite">
          {weekRange(weekStart, i18n.language)}
        </span>
        <IconButton
          icon={ChevronRight}
          label={t('roster.next')}
          onClick={() => onChange(addDays(weekStart, 7))}
        />
      </div>
      <Button icon={CalendarCheck} compact onClick={() => onChange(null)}>
        {t('roster.thisWeek')}
      </Button>
    </div>
  );
}
