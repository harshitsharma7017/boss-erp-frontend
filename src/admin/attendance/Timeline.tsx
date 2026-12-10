import { useTranslation } from 'react-i18next';
import type { AttendanceBoard } from '@contract';
import { Avatar } from '../../components/ui/Avatar';
import { formatTime, hmToMinutes, istMinutes } from '../../lib/dates';
import { pct } from './derive';
import styles from './Attendance.module.css';

/**
 * Scheduled segments as bars on the floor-window axis, with a marker where the trainer actually
 * scanned. Status is text in the bar and its accessible name as well as colour (missed is dashed).
 */
export function Timeline({
  rows,
  from,
  to,
}: {
  rows: AttendanceBoard['rows'];
  /** Axis start and end, "HH:mm" (the cover blocks' outer edges from /settings). */
  from: string;
  to: string;
}) {
  const { t, i18n } = useTranslation();
  const a = hmToMinutes(from);
  const b = hmToMinutes(to);
  const ticks = [0, 1, 2, 3, 4].map((i) => a + ((b - a) * i) / 4);
  const hm = (m: number) =>
    `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(Math.round(m % 60)).padStart(2, '0')}`;
  return (
    <div
      className={styles.timelineScroll}
      tabIndex={0}
      role="region"
      aria-label={t('attendance.timeline.title')}
    >
      <div className={styles.timeline}>
        <div className={styles.axisRow}>
          <span className={styles.axisLabel}>{t('attendance.trainer')}</span>
          <div className={styles.axis}>
            {ticks.map((m) => (
              <span key={m} className="mono" style={{ left: `${pct(m, a, b)}%` }}>
                {hm(m)}
              </span>
            ))}
          </div>
        </div>
        {rows.map((r) => (
          <div key={r.trainerId} className={styles.lane}>
            <span className={styles.laneName}>
              <Avatar name={r.firstName} size={24} />
              {r.firstName}
            </span>
            <div className={styles.track}>
              {r.segments.map((s) => {
                const left = pct(hmToMinutes(s.start), a, b);
                const width = pct(hmToMinutes(s.end), a, b) - left;
                const scanned = s.scannedAt ? formatTime(s.scannedAt, i18n.language) : null;
                const label = `${r.firstName} ${s.start}–${s.end}, ${t(`status.${s.status}`)}${scanned ? `, ${t('attendance.scanned', { time: scanned })}` : ''}`;
                return (
                  <div key={s.segment}>
                    <div
                      className={`${styles.bar} ${styles[`bar_${s.status}`]}`}
                      style={{ left: `${left}%`, width: `${width}%` }}
                      role="img"
                      aria-label={label}
                      title={label}
                    >
                      <span className="mono">
                        {s.start}–{s.end} · {t(`status.${s.status}`)}
                      </span>
                    </div>
                    {s.scannedAt && (
                      <span
                        className={styles.marker}
                        style={{ left: `${pct(istMinutes(new Date(s.scannedAt)), a, b)}%` }}
                        aria-hidden="true"
                      />
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
