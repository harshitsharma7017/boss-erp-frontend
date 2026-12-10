import { useTranslation } from 'react-i18next';
import { useQueries } from '@tanstack/react-query';
import type { RequestDto, RosterWeek } from '@contract';
import { StatusBadge } from '../../components/StatusBadge';
import { Avatar } from '../../components/ui/Avatar';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { DataTable, Td, Th, Tr } from '../../components/ui/Table';
import { api } from '../../lib/api';
import { formatDay, formatSegments, mondayOf } from '../../lib/dates';
import { rosterKey } from '../roster/rosterQueries';
import styles from './Requests.module.css';

/** Pending and decided requests as a table. Approve and Reject both open the impact preview. */
export function RequestsTable({
  requests,
  onDecide,
}: {
  requests: RequestDto[];
  onDecide?: (r: RequestDto) => void;
}) {
  const { t, i18n } = useTranslation();
  // The "current shift" column comes from the roster week of each request's day (cached, shared).
  const weeks = [...new Set(requests.map((r) => mondayOf(r.date)))];
  const results = useQueries({
    queries: weeks.map((w) => ({
      queryKey: rosterKey(w),
      queryFn: () => api<RosterWeek>(`/roster?week=${w}`),
    })),
  });
  const rosterFor = (date: string) => results[weeks.indexOf(mondayOf(date))]?.data;
  const currentShift = (r: RequestDto): string => {
    const entry = rosterFor(r.date)?.entries.find(
      (e) => e.trainerId === r.trainerId && e.date === r.date,
    );
    if (!entry) return rosterFor(r.date) ? t('roster.unassigned') : '–';
    return [t(`shift.${entry.shiftCode}`), formatSegments(entry.segments)]
      .filter(Boolean)
      .join(' ');
  };

  return (
    <DataTable aria-label={t('requests.admin.title')}>
      <thead>
        <tr>
          <Th>{t('attendance.trainer')}</Th>
          <Th>{t('requests.type')}</Th>
          <Th>{t('requests.table.current')}</Th>
          <Th>{t('requests.table.requested')}</Th>
          <Th>{t('requests.table.reason')}</Th>
          <Th>{t('attendance.table.status')}</Th>
          <Th className={styles.actionsHead}>{t('requests.table.actions')}</Th>
        </tr>
      </thead>
      <tbody>
        {requests.map((r) => {
          const day = formatDay(r.date, i18n.language);
          const label = `${r.trainerName}, ${t(`requests.types.${r.type}`)} ${day}`;
          return (
            <Tr key={r.id}>
              <th scope="row" className={styles.trainerCell}>
                <span className={styles.person}>
                  <Avatar name={r.trainerName} size={32} />
                  {r.trainerName}
                </span>
              </th>
              <Td>
                <Badge tone={r.type === 'swap' ? 'info' : 'tertiary'}>
                  {t(`requests.types.${r.type}`)}
                </Badge>
              </Td>
              <Td className="mono">
                {day} · {currentShift(r)}
              </Td>
              <Td className="mono">
                {day} ·{' '}
                {r.type === 'swap'
                  ? r.swapWithName
                    ? t('requests.swapWith', { name: r.swapWithName })
                    : t('requests.table.ownerChooses')
                  : t('shift.OFF')}
              </Td>
              <Td className={styles.reason}>
                {r.reason}
                {r.decisionNote && (
                  <span className={styles.muted}>
                    {t('requests.decisionNote', { note: r.decisionNote })}
                  </span>
                )}
              </Td>
              <Td>
                <StatusBadge status={r.status} />
              </Td>
              <Td className={styles.actionsCell}>
                {r.status === 'pending' && onDecide && (
                  <span className={styles.rowActions}>
                    <Button
                      size="sm"
                      variant="primary"
                      aria-label={`${t('requests.admin.approve')}: ${label}`}
                      onClick={() => onDecide(r)}
                    >
                      {t('requests.admin.approve')}
                    </Button>
                    <Button
                      size="sm"
                      variant="danger"
                      aria-label={`${t('requests.admin.reject')}: ${label}`}
                      onClick={() => onDecide(r)}
                    >
                      {t('requests.admin.reject')}
                    </Button>
                  </span>
                )}
              </Td>
            </Tr>
          );
        })}
      </tbody>
    </DataTable>
  );
}
