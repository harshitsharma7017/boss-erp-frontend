import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useSearchParams } from 'react-router';
import { QrCode, ScanLine } from 'lucide-react';
import type { AttendanceSegment, BoardStatus } from '@contract';
import { Loading } from '../../components/Loading';
import { ShiftLabel } from '../../components/ShiftLabel';
import { StatusBadge } from '../../components/StatusBadge';
import { Page } from '../../components/ui/Page';
import {
  Avatar,
  Button,
  Card,
  EmptyState,
  SearchInput,
  SelectField,
  StatCard,
  Table,
  Tabs,
} from '../../components/ui/ui';
import { lateByText, rowStatus } from '../../lib/attendanceStatus';
import { useAuth } from '../../lib/auth';
import { formatTime, todayIst } from '../../lib/dates';
import { useMediaQuery } from '../../lib/useMediaQuery';
import { previewEnabled } from '../../preview/flag';
import { GymQrSheet } from './GymQrSheet';
import { MemberCheckIns } from './MemberCheckIns';
import { useBoard } from './attendanceQueries';
import styles from './Attendance.module.css';

type Filter = BoardStatus | 'all' | 'no_shift';

function SegmentCell({ seg }: { seg: AttendanceSegment }) {
  const { t, i18n } = useTranslation();
  return (
    <div className={styles.segment}>
      <span className="mono">
        {seg.start}–{seg.end}
      </span>
      <StatusBadge status={seg.status} />
      {seg.scannedAt && (
        <span className={styles.muted}>
          {t('attendance.scanned', { time: formatTime(seg.scannedAt, i18n.language) })}
          {seg.status === 'late' && `, ${lateByText(t, seg.lateMinutes)}`}
        </span>
      )}
    </div>
  );
}

/** A6: who scanned, who was late and who missed a shift. Owner can also open the gym QR code. */
export function AttendanceBoard() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const phone = useMediaQuery('(max-width: 767px)');
  const [date, setDate] = useState(todayIst());
  const [qrOpen, setQrOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [params, setParams] = useSearchParams();
  const tab = params.get('tab') === 'members' ? 'members' : 'trainers';
  const query = useBoard(date, tab === 'trainers');

  const rows = useMemo(
    () =>
      (query.data?.rows ?? []).map((r) => ({
        ...r,
        status: r.segments.length ? rowStatus(r.segments) : null,
      })),
    [query.data],
  );
  // Counting only: how many trainers fall under each status the API returned.
  const count = (s: BoardStatus) => rows.filter((r) => r.status === s).length;
  const visible = rows.filter(
    (r) =>
      r.firstName.toLowerCase().includes(search.trim().toLowerCase()) &&
      (filter === 'all' || (filter === 'no_shift' ? r.status === null : r.status === filter)),
  );

  return (
    <Page
      title={t('attendance.title')}

      actions={
        user?.role === 'owner' &&
        tab === 'trainers' && (
          <Button variant="primary" icon={QrCode} compact onClick={() => setQrOpen(true)}>
            {t('attendance.qr.open')}
          </Button>
        )
      }
    >
      <input
        type="date"
        className={styles.date}
        aria-label={t('attendance.date')}
        value={date}
        onChange={(e) => e.target.value && setDate(e.target.value)}
      />
      <Tabs
        label={t('attendance.tabs.label')}
        idPrefix="attendance"
        value={tab}
        onChange={(id) => setParams(id === 'members' ? { tab: id } : {}, { replace: true })}
        items={(['trainers', 'members'] as const).map((id) => ({
          id,
          label: t(`attendance.tabs.${id}`),
        }))}
      />
      <div role="tabpanel" id="attendance-panel" aria-labelledby={`attendance-tab-${tab}`}>
        {tab === 'members' && <MemberCheckIns date={date} />}
        {tab === 'trainers' && previewEnabled() && (
          <Link to="/admin/staff-code-preview" className={styles.previewLink}>
            {t('preview.link.staffCode')}
          </Link>
        )}
        {tab === 'trainers' && query.isPending && <Loading />}
        {tab === 'trainers' && query.isError && <p role="alert">{t('attendance.loadError')}</p>}
        {tab === 'trainers' && query.data && (
          <>
            <section className={styles.kpis} aria-label={t('attendance.summary')}>
              {phone ? (
                (
                  [
                    ['on_time', count('on_time')],
                    ['late', count('late')],
                    ['missed', count('missed')],
                    ['not_yet', count('not_yet')],
                  ] as const
                ).map(([s, n]) => (
                  <div key={s} className={styles.tile}>
                    <strong>{n}</strong>
                    <span>{t(`status.${s}`)}</span>
                  </div>
                ))
              ) : (
                <>
                  <StatCard label={t('status.on_time')} value={count('on_time')} />
                  <StatCard label={t('status.late')} value={count('late')} />
                  <StatCard label={t('status.missed')} value={count('missed')} />
                  <StatCard label={t('status.not_yet')} value={count('not_yet')} />
                </>
              )}
            </section>

            <Card className={styles.filters}>
              <SearchInput
                label={t('attendance.search')}
                placeholder={t('attendance.search')}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              <SelectField
                label={t('attendance.filterStatus')}
                value={filter}
                onChange={(e) => setFilter(e.target.value as Filter)}
              >
                <option value="all">{t('attendance.allStatuses')}</option>
                <option value="on_time">{t('status.on_time')}</option>
                <option value="late">{t('status.late')}</option>
                <option value="missed">{t('status.missed')}</option>
                <option value="not_yet">{t('status.not_yet')}</option>
                <option value="no_shift">{t('attendance.noShift')}</option>
              </SelectField>
            </Card>

            {rows.length === 0 && (
              <Card>
                <EmptyState icon={ScanLine} title={t('attendance.empty')} />
              </Card>
            )}
            {rows.length > 0 && visible.length === 0 && (
              <Card>
                <EmptyState title={t('attendance.noMatch')} />
              </Card>
            )}
            {visible.length > 0 && !phone && (
              <Card>
                <Table label={t('attendance.title')}>
                  <thead>
                    <tr>
                      <th scope="col">{t('attendance.trainer')}</th>
                      <th scope="col">{t('attendance.shift')}</th>
                      <th scope="col">{t('attendance.title')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visible.map((row) => (
                      <tr key={row.trainerId}>
                        <th scope="row">
                          <span className={styles.person}>
                            <Avatar name={row.firstName} />
                            {row.firstName}
                          </span>
                        </th>
                        <td>
                          <ShiftLabel code={row.shiftCode} segments={[]} />
                        </td>
                        <td>
                          {row.segments.length === 0 ? (
                            <span className={styles.muted}>{t('attendance.noShift')}</span>
                          ) : (
                            row.segments.map((seg) => <SegmentCell key={seg.segment} seg={seg} />)
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </Table>
              </Card>
            )}
            {visible.length > 0 && phone && (
              <ul className={styles.cards}>
                {visible.map((row) => (
                  <li key={row.trainerId}>
                    <Card className={styles.personCard}>
                      <div className={styles.cardHead}>
                        <Avatar name={row.firstName} large />
                        <strong>{row.firstName}</strong>
                        <ShiftLabel code={row.shiftCode} segments={[]} />
                      </div>
                      {row.segments.length === 0 ? (
                        <span className={styles.muted}>{t('attendance.noShift')}</span>
                      ) : (
                        row.segments.map((seg) => <SegmentCell key={seg.segment} seg={seg} />)
                      )}
                    </Card>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </div>
      {user?.role === 'owner' && <GymQrSheet open={qrOpen} onClose={() => setQrOpen(false)} />}
    </Page>
  );
}
