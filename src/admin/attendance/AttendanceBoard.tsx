import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { QrCode } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Card, CardHeader, StatCard } from '../../components/ui/Card';
import { EmptyState } from '../../components/ui/EmptyState';
import { ErrorState } from '../../components/ui/ErrorState';
import { Select } from '../../components/ui/Field';
import { PageBody, PageHeader } from '../../components/ui/PageHeader';
import { Skeleton } from '../../components/ui/Skeleton';
import { useAuth } from '../../lib/auth';
import { formatDay, todayIst } from '../../lib/dates';
import { useSettings } from '../shift-settings/shiftSettingsQueries';
import { ExceptionsTable } from './ExceptionsTable';
import { GymQrSheet } from './GymQrSheet';
import { Timeline } from './Timeline';
import { useBoard } from './attendanceQueries';
import { counts } from './derive';
import styles from './Attendance.module.css';

/** A6: who scanned, who was late and who missed a shift. Owner can also open the gym QR code. */
export function AttendanceBoard() {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const isOwner = user?.role === 'owner';
  const [date, setDate] = useState(todayIst());
  const [trainer, setTrainer] = useState('all');
  const [qrOpen, setQrOpen] = useState(false);
  const query = useBoard(date);
  const blocks = useSettings().data?.settings.blocks;
  const all = query.data?.rows ?? [];
  const rows = trainer === 'all' ? all : all.filter((r) => r.trainerId === trainer);
  const c = counts(all);
  const names = (list: typeof c.late) => list.map((x) => x.name).join(', ');

  return (
    <>
      <PageHeader
        title={t('attendance.title')}
        subtitle={t('attendance.subtitle', { date: formatDay(date, i18n.language, 'long') })}
        actions={
          isOwner && (
            <Button icon={QrCode} onClick={() => setQrOpen(true)}>
              {t('attendance.qr.open')}
            </Button>
          )
        }
      />
      <PageBody>
        {query.isPending && <Skeleton rows={3} height={80} />}
        {query.isError && (
          <ErrorState message={t('attendance.loadError')} onRetry={() => void query.refetch()} />
        )}
        {query.data && (
          <>
            <div className={styles.kpis}>
              <StatCard
                label={t('attendance.kpi.scheduled')}
                value={c.scheduled}
                hint={t('attendance.kpi.trainers', { count: c.trainers })}
              />
              <StatCard
                label={t('attendance.kpi.onTime')}
                value={c.onTime}
                tone="success"
                hint={t('attendance.kpi.checkedIn', { count: c.checkedIn })}
              />
              <StatCard
                label={t('attendance.kpi.late')}
                value={c.late.length}
                tone="warning"
                hint={names(c.late) || undefined}
              />
              <StatCard
                label={t('attendance.kpi.missed')}
                value={c.missed.length}
                alert={c.missed.length > 0}
                hint={names(c.missed) || undefined}
              />
            </div>

            <Card aria-labelledby="timeline-title">
              <CardHeader
                headingId="timeline-title"
                title={t('attendance.timeline.title')}
                subtitle={t('attendance.timeline.subtitle', {
                  from: blocks?.MORNING.start ?? '06:00',
                  to: blocks?.EVENING.end ?? '22:00',
                })}
                action={
                  <div className={styles.filters}>
                    <input
                      type="date"
                      aria-label={t('attendance.date')}
                      className={styles.date}
                      value={date}
                      onChange={(e) => e.target.value && setDate(e.target.value)}
                    />
                    <Select
                      label={t('attendance.trainer')}
                      value={trainer}
                      onChange={(e) => setTrainer(e.target.value)}
                    >
                      <option value="all">{t('roster.filter.allTrainers')}</option>
                      {all.map((r) => (
                        <option key={r.trainerId} value={r.trainerId}>
                          {r.firstName}
                        </option>
                      ))}
                    </Select>
                  </div>
                }
              />
              {rows.length === 0 ? (
                <EmptyState title={t('attendance.empty')} />
              ) : (
                <Timeline
                  rows={rows}
                  from={blocks?.MORNING.start ?? '06:00'}
                  to={blocks?.EVENING.end ?? '22:00'}
                />
              )}
            </Card>

            {rows.length > 0 && <ExceptionsTable rows={rows} />}
          </>
        )}
      </PageBody>
      {isOwner && <GymQrSheet open={qrOpen} onClose={() => setQrOpen(false)} />}
    </>
  );
}
