import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { AttendanceSegment } from '@contract';
import { Loading } from '../../components/Loading';
import { ShiftLabel } from '../../components/ShiftLabel';
import { StatusBadge } from '../../components/StatusBadge';
import { useAuth } from '../../lib/auth';
import { formatTime, todayIst } from '../../lib/dates';
import { GymQrSheet } from './GymQrSheet';
import { useBoard } from './attendanceQueries';
import styles from './Attendance.module.css';

function SegmentCell({ seg }: { seg: AttendanceSegment }) {
  const { t, i18n } = useTranslation();
  return (
    <div className={styles.segment}>
      <span className={styles.times}>
        {seg.start}–{seg.end}
      </span>
      <StatusBadge status={seg.status} />
      {seg.scannedAt && (
        <span className={styles.muted}>
          {t('attendance.scanned', { time: formatTime(seg.scannedAt, i18n.language) })}
          {seg.status === 'late' && `, ${t('attendance.lateBy', { count: seg.lateMinutes })}`}
        </span>
      )}
    </div>
  );
}

/** A6: who scanned, who was late and who missed a shift. Owner can also open the gym QR code. */
export function AttendanceBoard() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const [date, setDate] = useState(todayIst());
  const [qrOpen, setQrOpen] = useState(false);
  const query = useBoard(date);

  return (
    <div className={styles.page}>
      <h1>{t('attendance.title')}</h1>
      <div className={styles.toolbar}>
        <label className={styles.field}>
          {t('attendance.date')}
          <input
            type="date"
            className={styles.input}
            value={date}
            onChange={(e) => e.target.value && setDate(e.target.value)}
          />
        </label>
        {user?.role === 'owner' && (
          <button type="button" className={styles.secondary} onClick={() => setQrOpen(true)}>
            {t('attendance.qr.open')}
          </button>
        )}
      </div>
      {query.isPending && <Loading />}
      {query.isError && <p role="alert">{t('attendance.loadError')}</p>}
      {query.data && query.data.rows.length === 0 && <p>{t('attendance.empty')}</p>}
      {query.data && query.data.rows.length > 0 && (
        <div className={styles.scroll}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th scope="col">{t('attendance.trainer')}</th>
                <th scope="col">{t('attendance.shift')}</th>
                <th scope="col">{t('attendance.title')}</th>
              </tr>
            </thead>
            <tbody>
              {query.data.rows.map((row) => (
                <tr key={row.trainerId}>
                  <th scope="row">{row.firstName}</th>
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
          </table>
        </div>
      )}
      {user?.role === 'owner' && <GymQrSheet open={qrOpen} onClose={() => setQrOpen(false)} />}
    </div>
  );
}
