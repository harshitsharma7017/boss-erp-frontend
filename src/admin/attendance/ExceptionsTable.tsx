import { useTranslation } from 'react-i18next';
import type { AttendanceBoard } from '@contract';
import { StatusBadge } from '../../components/StatusBadge';
import { DataTable, Td, Th, Tr } from '../../components/ui/Table';
import { formatTime } from '../../lib/dates';
import { formatVariance, segmentRows } from './derive';
import styles from './Attendance.module.css';

const TONE = { late: styles.warn, missed: styles.bad, on_time: styles.good } as const;

/** Check-ins per segment with exceptions first; variance is the scan time minus the start time. */
export function ExceptionsTable({ rows }: { rows: AttendanceBoard['rows'] }) {
  const { t, i18n } = useTranslation();
  return (
    <DataTable aria-label={t('attendance.table.title')}>
      <thead>
        <tr>
          <Th>{t('attendance.trainer')}</Th>
          <Th>{t('attendance.table.scheduled')}</Th>
          <Th>{t('attendance.table.actual')}</Th>
          <Th>{t('attendance.table.variance')}</Th>
          <Th>{t('attendance.table.status')}</Th>
        </tr>
      </thead>
      <tbody>
        {segmentRows(rows).map((r) => (
          <Tr key={r.key}>
            <th scope="row" className={styles.nameCell}>
              {r.firstName}
            </th>
            <Td className="mono">
              {r.seg ? (
                `${r.seg.start} – ${r.seg.end}`
              ) : (
                <span className={styles.muted}>{t('attendance.noShift')}</span>
              )}
            </Td>
            <Td className="mono">
              {r.seg?.scannedAt ? formatTime(r.seg.scannedAt, i18n.language) : '–'}
            </Td>
            <Td className={`mono ${r.seg ? (TONE[r.seg.status as keyof typeof TONE] ?? '') : ''}`}>
              {r.variance !== null
                ? formatVariance(r.variance)
                : r.seg?.status === 'missed'
                  ? t('attendance.table.absent')
                  : '–'}
            </Td>
            <Td>{r.seg ? <StatusBadge status={r.seg.status} /> : null}</Td>
          </Tr>
        ))}
      </tbody>
    </DataTable>
  );
}
