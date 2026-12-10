import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import type { MyRosterWeek } from '@contract';
import { Loading } from '../../components/Loading';
import { CalendarDays } from 'lucide-react';
import { ShiftLabel } from '../../components/ShiftLabel';
import { Page } from '../../components/ui/Page';
import { Badge, Card } from '../../components/ui/ui';
import { api } from '../../lib/api';
import { formatDay, formatHours, thisWeekStart, todayIst } from '../../lib/dates';
import { weekRange } from '../../admin/roster/weekRange';
import styles from './MyRoster.module.css';

/** T1: the trainer's own week, seven days and the total hours. No flags. */
export function MyRoster() {
  const { t, i18n } = useTranslation();
  const week = thisWeekStart();
  const query = useQuery({
    queryKey: ['roster', 'me', week],
    queryFn: () => api<MyRosterWeek>(`/roster/me?week=${week}`),
  });
  const today = todayIst();
  return (
    <Page icon={CalendarDays} title={t('nav.myRoster')} subtitle={weekRange(week, i18n.language)}>
      {query.isPending && <Loading />}
      {query.isError && <p role="alert">{t('myRoster.loadError')}</p>}
      {query.data && (
        <>
          <ul className={styles.days}>
            {query.data.days.map((d) => (
              <li key={d.date}>
                <Card className={`${styles.day} ${d.date === today ? styles.today : ''}`}>
                  <span className={styles.date}>
                    {formatDay(d.date, i18n.language)}
                    {d.date === today && <Badge tone="success">{t('roster.today')}</Badge>}
                  </span>
                  <ShiftLabel code={d.shiftCode} segments={d.segments} />
                  {d.note && <span className={styles.note}>{d.note}</span>}
                </Card>
              </li>
            ))}
          </ul>
          <p className={styles.total}>
            {t('myRoster.total')}:{' '}
            <span className="mono">
              {t('roster.hoursValue', { hours: formatHours(query.data.minutes) })}
            </span>
          </p>
        </>
      )}
    </Page>
  );
}
