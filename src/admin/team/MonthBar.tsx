import { useTranslation } from 'react-i18next';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Card, IconButton } from '../../components/ui/ui';
import { addMonths, formatMonth } from '../../lib/dates';
import styles from './Team.module.css';

/** A month switcher between `min` and `max` ("YYYY-MM"): the months that have sample data. */
export function MonthBar({
  month,
  min,
  max,
  onChange,
}: {
  month: string;
  min: string;
  max: string;
  onChange: (month: string) => void;
}) {
  const { t, i18n } = useTranslation('preview');
  return (
    <Card className={styles.monthBar}>
      <IconButton
        icon={ChevronLeft}
        label={t('team.month.prev')}
        disabled={month <= min}
        onClick={() => onChange(addMonths(month, -1))}
      />
      <span className={styles.monthName} aria-live="polite">
        <time dateTime={month}>{formatMonth(month, i18n.language)}</time>
      </span>
      <IconButton
        icon={ChevronRight}
        label={t('team.month.next')}
        disabled={month >= max}
        onClick={() => onChange(addMonths(month, 1))}
      />
    </Card>
  );
}
