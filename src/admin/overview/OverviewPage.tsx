import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Activity, ArrowLeftRight, Flag, Plus, ShieldAlert, UserCheck } from 'lucide-react';
import type { RequestDto } from '@contract';
import { Button } from '../../components/ui/Button';
import { StatCard } from '../../components/ui/Card';
import { ErrorState } from '../../components/ui/ErrorState';
import { PageBody, PageHeader } from '../../components/ui/PageHeader';
import { Skeleton } from '../../components/ui/Skeleton';
import { useAuth } from '../../lib/auth';
import { formatDay, istMinutes, mondayOf, todayIst } from '../../lib/dates';
import { useBoard } from '../attendance/attendanceQueries';
import { DecisionSheet } from '../requests/DecisionSheet';
import { usePendingRequests } from '../requests/requestsQueries';
import { ShiftPickerSheet } from '../roster/ShiftPickerSheet';
import { useRosterWeek } from '../roster/rosterQueries';
import { useRosterEditing } from '../roster/useRosterEditing';
import { AssignShiftSheet } from './AssignShiftSheet';
import { AttentionCard } from './AttentionCard';
import { AvailabilityCard } from './AvailabilityCard';
import { CoverageCard } from './CoverageCard';
import { attendanceCounts, coverage } from './derive';
import styles from './Overview.module.css';

/** Operations overview: owner and admin home. Everything shown is API data, counted or listed. */
export function OverviewPage() {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const isOwner = user?.role === 'owner';
  const today = todayIst();
  const week = useRosterWeek(mondayOf(today));
  const board = useBoard(today);
  const pending = usePendingRequests(isOwner);

  const editing = useRosterEditing();
  const [assignOpen, setAssignOpen] = useState(false);
  const [review, setReview] = useState<RequestDto | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const failed = week.isError || board.isError || (isOwner && pending.isError);
  const ready = week.data && board.data && (!isOwner || pending.data);
  const nowMin = istMinutes();
  const requests = pending.data?.requests ?? [];

  const subtitle = t('overview.subtitle', { date: formatDay(today, i18n.language, 'long') });

  return (
    <>
      <PageHeader
        title={t('overview.title')}
        subtitle={subtitle}
        actions={
          isOwner && (
            <Button variant="primary" icon={Plus} onClick={() => setAssignOpen(true)}>
              {t('overview.assignShift')}
            </Button>
          )
        }
      />
      <PageBody>
        {message && (
          <p role="status" className={styles.message}>
            {message}
          </p>
        )}
        {failed && (
          <ErrorState
            message={t('overview.loadError')}
            onRetry={() => {
              void week.refetch();
              void board.refetch();
              if (isOwner) void pending.refetch();
            }}
          />
        )}
        {!failed && !ready && <Skeleton rows={4} height={96} />}
        {!failed && ready && (
          <>
            <Kpis
              today={attendanceCounts(board.data, nowMin)}
              rosterWeek={week.data}
              requests={requests}
              isOwner={isOwner}
              trainerCount={board.data.rows.length}
              activeTrainers={week.data.trainers.filter((x) => x.active).length}
            />
            <div className={styles.columns}>
              <div className={styles.left}>
                <CoverageCard week={week.data} today={today} />
                <AvailabilityCard board={board.data} nowMin={nowMin} />
              </div>
              <AttentionCard
                week={week.data}
                board={board.data}
                nowMin={nowMin}
                requests={isOwner ? requests : []}
                onReview={isOwner ? setReview : undefined}
              />
            </div>
          </>
        )}
      </PageBody>

      {isOwner && week.data && (
        <>
          <AssignShiftSheet
            open={assignOpen}
            week={week.data}
            onClose={() => setAssignOpen(false)}
            onContinue={(target) => {
              setAssignOpen(false);
              editing.setTarget(target);
            }}
          />
          <ShiftPickerSheet
            target={editing.target}
            onClose={() => editing.setTarget(null)}
            onSave={editing.save}
            onClear={editing.clearDay}
          />
          <DecisionSheet
            request={review}
            onClose={() => setReview(null)}
            onDone={(kind) => {
              setReview(null);
              setMessage(t(`requests.admin.${kind}`));
            }}
          />
        </>
      )}
    </>
  );
}

function Kpis({
  today,
  rosterWeek,
  requests,
  isOwner,
  trainerCount,
  activeTrainers,
}: {
  today: ReturnType<typeof attendanceCounts>;
  rosterWeek: NonNullable<ReturnType<typeof useRosterWeek>['data']>;
  requests: RequestDto[];
  isOwner: boolean;
  trainerCount: number;
  activeTrainers: number;
}) {
  const { t } = useTranslation();
  const cov = coverage(rosterWeek);
  const swaps = requests.filter((r) => r.type === 'swap').length;
  return (
    <div className={styles.kpis}>
      <StatCard
        label={t('overview.kpi.onFloor')}
        icon={Activity}
        value={`${today.onFloor} / ${trainerCount}`}
        hint={t('overview.kpi.activeRoster', { count: activeTrainers })}
        tone="success"
      />
      <StatCard
        label={t('overview.kpi.attendance')}
        icon={UserCheck}
        value={`${today.checkedIn} / ${today.scheduled}`}
        hint={t('overview.kpi.lateMissed', { late: today.late, missed: today.missed })}
        tone={today.late + today.missed > 0 ? 'warning' : 'success'}
      />
      <StatCard
        label={t('overview.kpi.coverage')}
        icon={ShieldAlert}
        value={`${cov.percent.toFixed(1)}%`}
        hint={
          cov.short > 0
            ? t('overview.kpi.shortBlocks', { count: cov.short })
            : t('overview.kpi.allCovered')
        }
        tone={cov.short > 0 ? 'error' : 'success'}
        alert={false}
      />
      {isOwner ? (
        <StatCard
          label={t('overview.kpi.pending')}
          icon={ArrowLeftRight}
          value={requests.length}
          hint={t('overview.kpi.swapsDayOff', { swaps, dayOff: requests.length - swaps })}
        />
      ) : (
        <StatCard
          label={t('overview.kpi.flags')}
          icon={Flag}
          value={rosterWeek.flags.length}
          hint={t('overview.kpi.flagsHint')}
          tone={rosterWeek.flags.length > 0 ? 'warning' : 'success'}
        />
      )}
    </div>
  );
}
