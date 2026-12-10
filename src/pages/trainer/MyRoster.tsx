import { useTranslation } from 'react-i18next';
import { ErrorState } from '../../components/ui/ErrorState';
import { PageBody, PageHeader } from '../../components/ui/PageHeader';
import { Skeleton } from '../../components/ui/Skeleton';
import { ShiftLabel } from '../../components/ShiftLabel';
import { Badge } from '../../components/ui/Badge';
import { formatDay, formatHours, thisWeekStart, todayIst, weekRange } from '../../lib/dates';
import { useMyWeek } from './trainerQueries';
import styles from './MyRoster.module.css';

/** T1: the trainer's own week, seven days and the total hours. No flags. */
export function MyRoster() {
  const { t, i18n } = useTranslation();
  const week = thisWeekStart();
  const today = todayIst();
  const query = useMyWeek(week);
  return (
    <>
      <PageHeader title={t('nav.mySchedule')} subtitle={weekRange(week, i18n.language)} />
      <PageBody>
        {query.isPending && <Skeleton rows={5} height={56} />}
        {query.isError && (
          <ErrorState message={t('myRoster.loadError')} onRetry={() => void query.refetch()} />
        )}
        {query.data && (
          <div className={styles.page}>
            <ul className={styles.days}>
              {query.data.days.map((d) => (
                <li
                  key={d.date}
                  className={`${styles.day} ${d.date === today ? styles.today : ''}`}
                >
                  <span className={styles.date}>
                    {formatDay(d.date, i18n.language)}
                    {d.date === today && <Badge tone="primary">{t('trainerHome.today')}</Badge>}
                  </span>
                  <ShiftLabel code={d.shiftCode} segments={d.segments} />
                  {d.note && <span className={styles.note}>{d.note}</span>}
                </li>
              ))}
            </ul>
            <p className={styles.total}>
              {t('myRoster.total')}:{' '}
              {t('roster.hoursValue', { hours: formatHours(query.data.minutes) })}
            </p>
          </div>
        )}
      </PageBody>
    </>
  );
}
