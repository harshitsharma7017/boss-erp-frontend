import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { UserX } from 'lucide-react';
import type { AttendanceBoard } from '@contract';
import { Avatar } from '../../components/ui/Avatar';
import { Badge, type Tone } from '../../components/ui/Badge';
import { Card, CardHeader } from '../../components/ui/Card';
import { EmptyState } from '../../components/ui/EmptyState';
import { SegmentedTabs } from '../../components/ui/Tabs';
import { staffRows, type Availability, type StaffBadge } from './derive';
import styles from './Overview.module.css';

const TONE: Record<StaffBadge, Tone> = {
  onFloor: 'success',
  late: 'warning',
  notYet: 'neutral',
  missed: 'error',
  done: 'info',
  off: 'neutral',
};

/** Today's staff from the attendance board, grouped On floor / Upcoming / Unavailable. */
export function AvailabilityCard({ board, nowMin }: { board: AttendanceBoard; nowMin: number }) {
  const { t } = useTranslation();
  const [tab, setTab] = useState<Availability>('onFloor');
  const rows = staffRows(board, nowMin);
  const count = (g: Availability) => rows.filter((r) => r.group === g).length;
  const shown = rows.filter((r) => r.group === tab);
  return (
    <Card aria-labelledby="availability-title">
      <CardHeader
        headingId="availability-title"
        title={t('overview.availability.title')}
        subtitle={t('overview.availability.subtitle')}
        action={
          <SegmentedTabs
            label={t('overview.availability.title')}
            value={tab}
            onChange={setTab}
            options={(['onFloor', 'upcoming', 'unavailable'] as const).map((g) => ({
              value: g,
              label: `${t(`overview.availability.${g}`)} (${count(g)})`,
            }))}
          />
        }
      />
      {shown.length === 0 ? (
        <EmptyState icon={UserX} title={t('overview.availability.empty')} />
      ) : (
        <ul className={styles.staffList} role="tabpanel">
          {shown.map((r) => (
            <li key={r.trainerId} className={styles.staffRow}>
              <Avatar name={r.firstName} size={40} />
              <div className={styles.staffName}>
                <span className={styles.staffTitle}>{r.firstName}</span>
                <span className={styles.staffSub}>{t('users.roles.trainer')}</span>
              </div>
              <span className={`${styles.staffTimes} mono`}>
                {r.times || t('attendance.noShift')}
              </span>
              <Badge tone={TONE[r.badge]} dot>
                {t(`overview.availability.badge.${r.badge}`, { count: r.lateMinutes })}
              </Badge>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
