import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { ArrowLeftRight, Bell, CalendarCheck, Clock, Hourglass, UserCheck } from 'lucide-react';
import { StatusBadge, type BadgeStatus } from '../../../components/StatusBadge';
import { ShiftLabel } from '../../../components/ShiftLabel';
import { Badge } from '../../../components/ui/Badge';
import { Button } from '../../../components/ui/Button';
import { Card, CardHeader, StatCard } from '../../../components/ui/Card';
import { EmptyState } from '../../../components/ui/EmptyState';
import { ErrorState } from '../../../components/ui/ErrorState';
import { PageBody, PageHeader } from '../../../components/ui/PageHeader';
import { Skeleton } from '../../../components/ui/Skeleton';
import { useAuth } from '../../../lib/auth';
import {
  formatDay,
  formatHours,
  formatSegments,
  formatTime,
  thisWeekStart,
  todayIst,
} from '../../../lib/dates';
import { renderNotificationText } from '../../../lib/notificationText';
import { useMyRequests } from '../requests/requestsQueries';
import { useMyAttendance, useMyWeek, useNotificationPreview } from '../trainerQueries';
import styles from './TrainerOverview.module.css';

const WORKING = ['MORNING', 'EVENING', 'SPLIT', 'CUSTOM'];
const PRIORITY: BadgeStatus[] = ['missed', 'late', 'on_time', 'not_yet'];

/** Trainer home: today, the week, requests and the latest notifications. All values come from the API. */
export function TrainerOverview() {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const today = todayIst();
  const week = useMyWeek(thisWeekStart());
  const att = useMyAttendance();
  const mine = useMyRequests();
  const notes = useNotificationPreview();

  const todayDay = week.data?.days.find((d) => d.date === today);
  const scanned = att.data?.segments.find((s) => s.scannedAt);
  const status = PRIORITY.find((p) => att.data?.segments.some((s) => s.status === p));
  // A count of upcoming days, not hours: the server owns hours and the 48 h rule.
  const remaining =
    week.data?.days.filter((d) => d.date > today && d.shiftCode && WORKING.includes(d.shiftCode))
      .length ?? 0;
  const shiftsThisWeek =
    week.data?.days.filter((d) => d.shiftCode && WORKING.includes(d.shiftCode)).length ?? 0;

  return (
    <>
      <PageHeader
        title={t('trainerHome.welcome', { name: user?.firstName ?? '' })}
        subtitle={formatDay(today, i18n.language, 'long')}
        actions={
          <Button variant="primary" icon={ArrowLeftRight} to="/trainer/requests/new">
            {t('trainerHome.request')}
          </Button>
        }
      />
      <PageBody>
        {(week.isPending || att.isPending) && <Skeleton rows={3} height={96} />}
        {(week.isError || att.isError) && (
          <ErrorState
            message={t('trainerHome.loadError')}
            onRetry={() => {
              void week.refetch();
              void att.refetch();
            }}
          />
        )}
        {week.data && att.data && (
          <div className={styles.kpis}>
            <StatCard
              label={t('trainerHome.kpi.today')}
              icon={Clock}
              value={
                todayDay && todayDay.segments.length > 0
                  ? formatSegments(todayDay.segments)
                  : t(todayDay?.shiftCode === 'OFF' ? 'shift.OFF' : 'trainerHome.noShift')
              }
              compact
              hint={
                scanned?.scannedAt
                  ? t('trainerHome.checkedIn', {
                      time: formatTime(scanned.scannedAt, i18n.language),
                    })
                  : todayDay && todayDay.segments.length > 0
                    ? t('trainerHome.notCheckedIn')
                    : undefined
              }
              tone={scanned ? 'success' : 'default'}
            />
            <StatCard
              label={t('trainerHome.kpi.hours')}
              icon={Hourglass}
              compact
              value={t('roster.hoursValue', { hours: formatHours(week.data.minutes) })}
              hint={t('trainerHome.shiftsThisWeek', { count: shiftsThisWeek })}
            />
            <StatCard
              label={t('trainerHome.kpi.remaining')}
              icon={CalendarCheck}
              compact
              value={t('trainerHome.shifts', { count: remaining })}
              hint={t('trainerHome.afterToday')}
            />
            <StatCard
              label={t('trainerHome.kpi.attendance')}
              icon={UserCheck}
              compact
              value={status ? t(`status.${status}`) : t('trainerHome.noShift')}
              tone={
                status === 'on_time'
                  ? 'success'
                  : status === 'late'
                    ? 'warning'
                    : status === 'missed'
                      ? 'error'
                      : 'default'
              }
            />
          </div>
        )}

        {week.data && (
          <Card aria-labelledby="week-title">
            <CardHeader headingId="week-title" title={t('trainerHome.week')} />
            <ul className={styles.tiles}>
              {week.data.days.map((d) => (
                <li
                  key={d.date}
                  className={`${styles.tile} ${d.date === today ? styles.today : ''}`}
                >
                  <span className={styles.tileDay}>
                    {formatDay(d.date, i18n.language)}
                    {d.date === today && <Badge tone="primary">{t('trainerHome.today')}</Badge>}
                  </span>
                  <ShiftLabel code={d.shiftCode} segments={d.segments} />
                </li>
              ))}
            </ul>
          </Card>
        )}

        <div className={styles.columns}>
          <Card aria-labelledby="history-title">
            <CardHeader
              headingId="history-title"
              title={t('trainerHome.history')}
              action={<Link to="/trainer/requests">{t('trainerHome.viewAll')}</Link>}
            />
            {mine.isError && (
              <ErrorState message={t('requests.loadError')} onRetry={() => void mine.refetch()} />
            )}
            {mine.data && mine.data.requests.length === 0 && (
              <EmptyState title={t('requests.empty')} />
            )}
            <ul className={styles.list}>
              {mine.data?.requests.slice(0, 4).map((r) => (
                <li key={r.id} className={styles.row}>
                  <div>
                    <p className={styles.rowTitle}>
                      {t('requests.forDay', {
                        type: t(`requests.types.${r.type}`),
                        day: formatDay(r.date, i18n.language),
                      })}
                    </p>
                    {r.swapWithName && (
                      <p className={styles.rowMeta}>
                        {t('requests.swapWith', { name: r.swapWithName })}
                      </p>
                    )}
                  </div>
                  <StatusBadge status={r.status} />
                </li>
              ))}
            </ul>
          </Card>

          <Card aria-labelledby="notes-title">
            <CardHeader
              headingId="notes-title"
              title={t('trainerHome.notifications')}
              action={<Link to="/trainer/notifications">{t('trainerHome.viewAll')}</Link>}
            />
            {notes.isError && (
              <ErrorState
                message={t('notifications.loadError')}
                onRetry={() => void notes.refetch()}
              />
            )}
            {notes.data && notes.data.items.length === 0 && (
              <EmptyState icon={Bell} title={t('notifications.empty')} />
            )}
            <ul className={styles.list}>
              {notes.data?.items.map((n) => (
                <li key={n.id} className={styles.row}>
                  <p className={styles.rowTitle}>{renderNotificationText(n, t, i18n.language)}</p>
                  {!n.readAt && <Badge tone="primary">{t('notifications.unread')}</Badge>}
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </PageBody>
    </>
  );
}
