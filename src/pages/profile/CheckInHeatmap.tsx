import { useTranslation } from 'react-i18next';
import { Card } from '../../components/ui/ui';
import { addDays, formatDate, mondayOf } from '../../lib/dates';
import styles from './MemberProfile.module.css';

const WEEKS = 12;

/** The 12 week columns (Monday first, Monday to Sunday down each) ending with the current week. */
function heatmapDays(today: string): string[] {
  const start = addDays(mondayOf(today), -(WEEKS - 1) * 7);
  return Array.from({ length: WEEKS * 7 }, (_, i) => addDays(start, i));
}

/**
 * Check-ins of the last 12 weeks, from GET /check-ins/me?days=84 (a day is visited or not). Each
 * past day is a list item that says its state in words; days after today are empty placeholders.
 */
export function CheckInHeatmap({ today, dates }: { today: string; dates: string[] }) {
  const { t, i18n } = useTranslation();
  const visited = new Set(dates);
  const days = heatmapDays(today);
  const visits = days.filter((d) => d <= today && visited.has(d)).length;
  return (
    <Card pad as="section" aria-labelledby="heat-title">
      <div className={styles.cardHead}>
        <h2 id="heat-title" className={styles.h2}>
          {t('profile.checkins.title')}
        </h2>
        <span className={styles.meta}>{t('profile.checkins.sub', { count: visits })}</span>
      </div>
      <p className="sr-only">{t('profile.checkins.summary', { count: visits })}</p>
      <ol className={styles.heat} aria-label={t('profile.checkins.listLabel')}>
        {days.map((d) => {
          if (d > today)
            return <li key={d} className={styles.future} data-day={d} aria-hidden="true" />;
          const done = visited.has(d);
          const label = formatDate(d, i18n.language);
          const text = done
            ? t('profile.checkins.dayVisited', { day: label })
            : t('profile.checkins.dayEmpty', { day: label });
          return (
            <li
              key={d}
              data-day={d}
              data-visited={done}
              className={`${styles.cell} ${done ? styles.on : ''} ${d === today ? styles.today : ''}`}
            >
              <span className="sr-only">
                {text}
                {d === today ? `, ${t('profile.checkins.today')}` : ''}
              </span>
            </li>
          );
        })}
      </ol>
      <p className={styles.legend} aria-hidden="true">
        <span className={`${styles.cell} ${styles.swatch}`} /> {t('profile.checkins.legendNone')}
        <span className={`${styles.cell} ${styles.on} ${styles.swatch}`} />{' '}
        {t('profile.checkins.legendVisit')}
      </p>
    </Card>
  );
}
