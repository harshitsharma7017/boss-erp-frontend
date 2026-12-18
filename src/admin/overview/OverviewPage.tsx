import { Suspense, useState } from 'react';
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { AlertTriangle, ArrowRight, CalendarDays, CheckCircle2, QrCode } from 'lucide-react';
import {
  COVER_BLOCKS,
  type AttendanceBoard,
  type BoardStatus,
  type RequestDto,
  type RosterWeek,
} from '@contract';
import { Loading } from '../../components/Loading';
import { Page } from '../../components/ui/Page';
import { StatusBadge } from '../../components/StatusBadge';
import {
  Avatar,
  Badge,
  Button,
  Card,
  EmptyState,
  LinkButton,
  StatCard,
  Table,
} from '../../components/ui/ui';
import { useAuth } from '../../lib/auth';
import { lateByText, rowStatus } from '../../lib/attendanceStatus';
import { formatDay, formatHours, formatTime, thisWeekStart, todayIst } from '../../lib/dates';
import { useBoard } from '../attendance/attendanceQueries';
import { useTrainerLoad } from '../finance/financeQueries';
import { GymQrSheet } from '../attendance/GymQrSheet';
import { DecisionSheet } from '../requests/DecisionSheet';
import { usePendingRequests } from '../requests/requestsQueries';
import { useFlagText } from '../roster/flagText';
import { useRosterWeek } from '../roster/rosterQueries';
import { previewEnabled } from '../../preview/flag';
import { previewLazy } from '../../preview/previewLazy';
import styles from './Overview.module.css';

// Sample "This month vs target" tiles (task 17). The test is inline so a production build drops the chunk.
const KpiTiles =
  import.meta.env.DEV || import.meta.env.VITE_PREVIEW_PAGES === '1'
    ? previewLazy(() => import('./KpiTiles'))
    : null;

/** Counting only: every figure below is a count of fields the API returned. */
function attendanceCounts(board: AttendanceBoard) {
  const segs = board.rows.flatMap((r) => r.segments);
  const n = (s: BoardStatus) => segs.filter((x) => x.status === s).length;
  const scheduled = board.rows.filter((r) => r.segments.length > 0);
  return {
    scheduled: scheduled.length,
    checkedIn: scheduled.filter((r) =>
      r.segments.some((x) => x.status === 'on_time' || x.status === 'late'),
    ).length,
    onTime: n('on_time'),
    late: n('late'),
    missed: n('missed'),
  };
}

function CoverageChart({ week }: { week: RosterWeek }) {
  const { t, i18n } = useTranslation();
  const max = Math.max(1, ...week.cover.flatMap((c) => [c.onFloor, c.required]));
  return (
    <div className={styles.chart}>
      {week.dates.map((date) => (
        <div key={date} className={styles.day}>
          <div className={styles.bars}>
            {COVER_BLOCKS.map((block) => {
              const cell = week.cover.find((c) => c.date === date && c.block === block);
              if (!cell) return null;
              return (
                <div
                  key={block}
                  className={styles.barSlot}
                  role="img"
                  aria-label={`${formatDay(date, i18n.language)} ${t(`roster.cover.${block}`)}: ${t('roster.cover.label', { required: cell.required, onFloor: cell.onFloor })}`}
                >
                  <span
                    className={`${styles.bar} ${block === 'MORNING' ? styles.morning : styles.evening} ${cell.short ? styles.shortBar : ''}`}
                    style={{ height: `${(cell.onFloor / max) * 100}%` }}
                  />
                  <span
                    className={styles.target}
                    style={{ bottom: `${(cell.required / max) * 100}%` }}
                  />
                </div>
              );
            })}
          </div>
          <span className={`${styles.dayLabel} ${date === todayIst() ? styles.today : ''}`}>
            {formatDay(date, i18n.language)}
          </span>
        </div>
      ))}
    </div>
  );
}

type Attention = {
  key: string;
  tone: 'warning' | 'critical' | 'neutral';
  title: string;
  text?: string;
  link?: string;
  linkLabel?: string;
};

/** The overview home for owner and admin (Stitch "Operations Overview"). */
export function OverviewPage() {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const isOwner = user?.role === 'owner';
  const weekStart = thisWeekStart();
  const roster = useRosterWeek(weekStart);
  const board = useBoard(todayIst());
  const pending = usePendingRequests(isOwner);
  const trainerLoad = useTrainerLoad();
  const [qrOpen, setQrOpen] = useState(false);
  const [selected, setSelected] = useState<RequestDto | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const week = roster.data;
  const flagText = useFlagText(
    (id) => week?.trainers.find((x) => x.trainerId === id)?.firstName ?? '',
  );
  const counts = board.data ? attendanceCounts(board.data) : null;
  const pendingList = isOwner ? (pending.data?.requests ?? []) : [];

  const covered = week ? week.cover.filter((c) => !c.short).length : 0;
  const coveragePct =
    week && week.cover.length ? Math.round((covered / week.cover.length) * 1000) / 10 : null;
  const totalMinutes = week ? week.trainers.reduce((n, x) => n + x.minutes, 0) : 0;
  const due = counts ? counts.onTime + counts.late + counts.missed : 0;
  const attendancePct =
    counts && due ? Math.round(((counts.onTime + counts.late) / due) * 100) : null;

  const attention: Attention[] = [];
  const rosterLink = `/admin/roster?week=${weekStart}`;
  week?.flags.forEach((f, i) => {
    if (f.type === 'SHORT_COVER') {
      attention.push({
        key: `f${i}`,
        tone: 'warning',
        title: t('overview.understaffed', {
          day: formatDay(f.date, i18n.language),
          block: t(`roster.cover.${f.block}`),
        }),
        text: t('roster.cover.label', { required: f.required, onFloor: f.onFloor }),
        link: rosterLink,
      });
    }
  });
  board.data?.rows.forEach((r) =>
    r.segments.forEach((s) => {
      if (s.status === 'late' && s.scannedAt) {
        attention.push({
          key: `l${r.trainerId}${s.segment}`,
          tone: 'critical',
          title: t('overview.lateCheckIn', { name: r.firstName }),
          text: lateByText(t, s.lateMinutes),
        });
      }
      if (s.status === 'missed') {
        attention.push({
          key: `m${r.trainerId}${s.segment}`,
          tone: 'critical',
          title: t('overview.missedShift', { name: r.firstName }),
          text: `${s.start}–${s.end}`,
        });
      }
    }),
  );
  week?.flags.forEach((f, i) => {
    if (f.type !== 'SHORT_COVER')
      attention.push({ key: `f${i}`, tone: 'neutral', title: flagText(f), link: rosterLink });
  });
  if (pendingList.length > 0) {
    attention.push({
      key: 'req',
      tone: 'neutral',
      title: t('overview.pendingRequests', { count: pendingList.length }),
      link: '/admin/requests',
    });
  }
  // A trainer over the client limit comes first: it needs a decision (add a trainer or move clients).
  const over = trainerLoad.data?.trainers.filter((x) => x.over) ?? [];
  attention.unshift(
    ...over.map((x): Attention => ({
      key: `tl${x.trainer.id}`,
      tone: 'warning',
      title: t('overview.trainerOverLimit', {
        name: x.trainer.firstName,
        count: x.clients,
        limit: trainerLoad.data?.limit ?? 0,
      }),
      link: '/admin/users?add=trainer',
      linkLabel: t('trainers.addTrainer'),
    })),
  );
  const shown = attention.slice(0, 6);

  return (
    <Page
      title={t('overview.title')}

      actions={
        <>
          {isOwner && (
            <Button variant="dark" icon={QrCode} compact onClick={() => setQrOpen(true)}>
              {t('overview.showQr')}
            </Button>
          )}
          <LinkButton to="/admin/roster" variant="primary" icon={CalendarDays} compact>
            {isOwner ? t('overview.manageRoster') : t('overview.viewRoster')}
          </LinkButton>
        </>
      }
    >
      <p role="status" className={styles.message}>
        {message}
      </p>

      {isOwner && KpiTiles && previewEnabled() && (
        <Suspense fallback={null}>
          <KpiTiles />
        </Suspense>
      )}

      <section aria-label={t('overview.kpis')} className={styles.kpis}>
        <StatCard
          label={t('overview.checkedIn')}
          value={counts ? `${counts.checkedIn} / ${counts.scheduled}` : '–'}
          badge={<Badge>{t('overview.today')}</Badge>}
        />
        <StatCard
          label={t('overview.attendance')}
          value={attendancePct === null ? '–' : `${attendancePct}%`}
          badge={
            counts && (
              <Badge>
                {t('overview.lateMissed', { late: counts.late, missed: counts.missed })}
              </Badge>
            )
          }
        />
        <StatCard
          label={t('overview.weeklyCoverage')}
          value={coveragePct === null ? '–' : `${coveragePct}%`}
          badge={
            week && (
              <Badge>{t('overview.hoursScheduled', { hours: formatHours(totalMinutes) })}</Badge>
            )
          }
        />
        {isOwner && (
          <StatCard
            alert={pendingList.length > 0}
            label={t('overview.pendingTitle')}
            value={pending.data ? pendingList.length : '–'}
            badge={
              <Link to="/admin/requests" className={styles.review}>
                {t('overview.reviewQueue')}
              </Link>
            }
          />
        )}
      </section>

      <div className={styles.split}>
        <Card as="section" aria-labelledby="coverage-title" className={styles.panel}>
          <div className={styles.panelHead}>
            <div>
              <h2 id="coverage-title" className={styles.h2}>
                {t('overview.weeklyCoverage')}
              </h2>
              <p className={styles.sub}>{t('overview.coverageSub')}</p>
            </div>
            <ul className={styles.legend}>
              <li>
                <span className={`${styles.swatch} ${styles.morning}`} aria-hidden="true" />
                {t('roster.cover.MORNING')}
              </li>
              <li>
                <span className={`${styles.swatch} ${styles.evening}`} aria-hidden="true" />
                {t('roster.cover.EVENING')}
              </li>
            </ul>
          </div>
          {roster.isPending && <Loading />}
          {roster.isError && <p role="alert">{t('roster.loadError')}</p>}
          {week && <CoverageChart week={week} />}
          <Link to="/admin/roster" className={styles.more}>
            {t('overview.openRoster')} <ArrowRight size={12} aria-hidden="true" />
          </Link>
        </Card>

        <Card as="section" aria-labelledby="attention-title" className={styles.panel}>
          <div className={styles.panelHead}>
            <h2 id="attention-title" className={styles.h2}>
              {t('overview.attention')}
            </h2>
            {attention.length > 0 && (
              <Badge tone="critical">{t('overview.alerts', { count: attention.length })}</Badge>
            )}
          </div>
          {attention.length === 0 && (roster.data || board.data) ? (
            <EmptyState icon={CheckCircle2} title={t('overview.allClear')} />
          ) : (
            <ul className={styles.attention}>
              {shown.map((a) => (
                <li key={a.key} className={`${styles.alert} ${styles[`alert-${a.tone}`]}`}>
                  <strong className={styles.alertTitle}>
                    {a.tone === 'warning' && <AlertTriangle size={14} aria-hidden="true" />}
                    {a.title}
                  </strong>
                  {a.text && <span>{a.text}</span>}
                  {a.link && (
                    <Link to={a.link} className={styles.alertLink}>
                      {a.linkLabel ??
                        (a.tone === 'warning' && isOwner
                          ? t('overview.assignCoverage')
                          : t('overview.open'))}{' '}
                      <ArrowRight size={12} aria-hidden="true" />
                    </Link>
                  )}
                </li>
              ))}
            </ul>
          )}
          {attention.length > shown.length && (
            <Link to={rosterLink} className={styles.more}>
              {t('overview.moreAlerts', { count: attention.length - shown.length })}
            </Link>
          )}
        </Card>
      </div>

      <div className={styles.split2}>
        <Card as="section" aria-labelledby="avail-title">
          <div className={`${styles.panelHead} ${styles.pad}`}>
            <div>
              <h2 id="avail-title" className={styles.h2}>
                {t('overview.availability')}
              </h2>
              <p className={styles.sub}>{t('overview.availabilitySub')}</p>
            </div>
            <LinkButton to="/admin/attendance" size="sm">
              {t('overview.openAttendance')}
            </LinkButton>
          </div>
          {board.isPending && <Loading />}
          {board.isError && (
            <p role="alert" className={styles.pad}>
              {t('attendance.loadError')}
            </p>
          )}
          {board.data && board.data.rows.length === 0 && (
            <EmptyState title={t('attendance.empty')} />
          )}
          {board.data && board.data.rows.length > 0 && (
            <Table label={t('overview.availability')}>
              <thead>
                <tr>
                  <th scope="col">{t('attendance.trainer')}</th>
                  <th scope="col">{t('attendance.shift')}</th>
                  <th scope="col">{t('overview.checkIn')}</th>
                  <th scope="col">{t('attendance.status')}</th>
                </tr>
              </thead>
              <tbody>
                {board.data.rows.map((r) => {
                  const first = r.segments.find((s) => s.scannedAt);
                  return (
                    <tr key={r.trainerId}>
                      <th scope="row">
                        <span className={styles.name}>
                          <Avatar name={r.firstName} /> {r.firstName}
                        </span>
                      </th>
                      <td className="mono">
                        {r.segments.length
                          ? r.segments.map((s) => `${s.start}–${s.end}`).join(', ')
                          : t('attendance.noShift')}
                      </td>
                      <td className="mono">
                        {first?.scannedAt ? formatTime(first.scannedAt, i18n.language) : '–'}
                      </td>
                      <td>
                        {r.segments.length ? <StatusBadge status={rowStatus(r.segments)} /> : '–'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </Table>
          )}
        </Card>

        {isOwner && (
          <Card as="section" aria-labelledby="approvals-title">
            <div className={`${styles.panelHead} ${styles.pad}`}>
              <div>
                <h2 id="approvals-title" className={styles.h2}>
                  {t('overview.approvals')}
                </h2>
                <p className={styles.sub}>{t('overview.approvalsSub')}</p>
              </div>
              <LinkButton to="/admin/requests" size="sm">
                {t('overview.viewAll', { count: pendingList.length })}
              </LinkButton>
            </div>
            {pending.isPending && <Loading />}
            {pending.isError && (
              <p role="alert" className={styles.pad}>
                {t('requests.loadError')}
              </p>
            )}
            {pending.data && pendingList.length === 0 && (
              <EmptyState title={t('requests.admin.none')} />
            )}
            <ul className={styles.approvals}>
              {pendingList.slice(0, 4).map((r) => (
                <li key={r.id} className={styles.approval}>
                  <Avatar name={r.trainerName} />
                  <span className={styles.approvalText}>
                    <strong>
                      {r.trainerName} • {t(`requests.types.${r.type}`)}
                    </strong>
                    <span className={styles.sub}>
                      {formatDay(r.date, i18n.language, 'long')}
                      {r.swapWithName && ` ${t('requests.swapWith', { name: r.swapWithName })}`}
                    </span>
                  </span>
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => setSelected(r)}
                    aria-label={`${t('requests.admin.approve')}: ${r.trainerName}`}
                  >
                    {t('requests.admin.approve')}
                  </Button>
                  <Button
                    size="sm"
                    onClick={() => setSelected(r)}
                    aria-label={`${t('requests.admin.decline')}: ${r.trainerName}`}
                  >
                    {t('requests.admin.decline')}
                  </Button>
                </li>
              ))}
            </ul>
          </Card>
        )}
      </div>

      {isOwner && <GymQrSheet open={qrOpen} onClose={() => setQrOpen(false)} />}
      {isOwner && (
        <DecisionSheet
          request={selected}
          onClose={() => setSelected(null)}
          onDone={(kind) => {
            setSelected(null);
            setMessage(t(`requests.admin.${kind}`));
          }}
        />
      )}
    </Page>
  );
}
