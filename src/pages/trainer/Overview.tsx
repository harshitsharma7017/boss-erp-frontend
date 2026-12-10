import { Link } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Activity, ArrowLeftRight, CalendarClock, Clock, QrCode } from 'lucide-react';
import type { MyAttendance, MyRosterWeek } from '@contract';
import { Loading } from '../../components/Loading';
import { ShiftLabel } from '../../components/ShiftLabel';
import { StatusBadge } from '../../components/StatusBadge';
import { Page } from '../../components/ui/Page';
import { Badge, Card, EmptyState, LinkButton, StatCard } from '../../components/ui/ui';
import { rowStatus } from '../../lib/attendanceStatus';
import { api } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { formatDay, formatHours, formatTime, thisWeekStart, todayIst } from '../../lib/dates';
import { useMyRequests } from './requests/requestsQueries';
import styles from './Overview.module.css';

/** The trainer's home (Stitch "Trainer Portal"): today's shift and check-in, weekly hours, requests. */
export function TrainerOverview() {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const week = thisWeekStart();
  const today = todayIst();
  const roster = useQuery({
    queryKey: ['roster', 'me', week],
    queryFn: () => api<MyRosterWeek>(`/roster/me?week=${week}`),
  });
  const attendance = useQuery({
    queryKey: ['attendance', 'me'],
    queryFn: () => api<MyAttendance>('/attendance/me'),
    refetchInterval: 60_000,
  });
  const requests = useMyRequests();

  const todayEntry = roster.data?.days.find((d) => d.date === today);
  const scheduled = roster.data?.days.filter((d) => d.shiftCode && d.shiftCode !== 'OFF') ?? [];
  const segs = attendance.data?.segments ?? [];
  const firstScan = segs.find((s) => s.scannedAt);
  const pending = requests.data?.requests.filter((r) => r.status === 'pending') ?? [];
  const upcoming = roster.data?.days.filter((d) => d.date > today) ?? [];
  const working = !!todayEntry?.shiftCode && todayEntry.shiftCode !== 'OFF';

  return (
    <Page
      icon={Activity}
      title={t('trainer.title')}
      subtitle={t('trainer.subtitle', { name: user?.firstName ?? '' })}
      actions={
        <LinkButton to="/trainer/requests/new" icon={ArrowLeftRight} compact>
          {t('trainer.requestSwap')}
        </LinkButton>
      }
    >
      {(roster.isPending || attendance.isPending) && <Loading />}
      {(roster.isError || attendance.isError) && <p role="alert">{t('myRoster.loadError')}</p>}
      <section className={styles.kpis} aria-label={t('trainer.summary')}>
        <StatCard
          alert
          title
          icon={Clock}
          label={t('trainer.todayShift')}
          value={
            working && todayEntry?.shiftCode ? (
              <ShiftLabel code={todayEntry.shiftCode} segments={todayEntry.segments} />
            ) : (
              t('trainer.noShift')
            )
          }
          badge={
            working &&
            segs.length > 0 && (
              <span className={styles.checkIn}>
                <StatusBadge status={rowStatus(segs)} />
                {firstScan?.scannedAt && (
                  <span className="mono">
                    {t('trainer.checkedInAt', {
                      time: formatTime(firstScan.scannedAt, i18n.language),
                    })}
                  </span>
                )}
              </span>
            )
          }
        />
        <StatCard
          icon={CalendarClock}
          label={t('trainer.weeklyHours')}
          value={
            roster.data ? t('roster.hoursValue', { hours: formatHours(roster.data.minutes) }) : '–'
          }
          badge={
            roster.data && (
              <Badge tone="success">
                {t('trainer.shiftsScheduled', { count: scheduled.length })}
              </Badge>
            )
          }
        />
        <StatCard
          icon={ArrowLeftRight}
          label={t('trainer.pendingRequests')}
          value={requests.data ? pending.length : '–'}
          badge={
            <Link to="/trainer/requests" className={styles.link}>
              {t('trainer.viewRequests')}
            </Link>
          }
        />
      </section>

      {working && !firstScan && (
        <LinkButton to="/trainer/scan" variant="primary" icon={QrCode} className={styles.scan}>
          {t('scan.title')}
        </LinkButton>
      )}

      <Card as="section" aria-labelledby="upcoming-title">
        <div className={styles.head}>
          <h2 id="upcoming-title">{t('trainer.upcoming')}</h2>
          <Link to="/trainer/roster" className={styles.link}>
            {t('nav.myRoster')}
          </Link>
        </div>
        {upcoming.length === 0 ? (
          <EmptyState title={t('trainer.noUpcoming')} />
        ) : (
          <ul className={styles.list}>
            {upcoming.map((d) => (
              <li key={d.date} className={styles.item}>
                <span className={styles.day}>{formatDay(d.date, i18n.language)}</span>
                <ShiftLabel code={d.shiftCode} segments={d.segments} />
              </li>
            ))}
          </ul>
        )}
      </Card>
    </Page>
  );
}
