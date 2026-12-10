import { useTranslation } from 'react-i18next';
import { COVER_BLOCKS, type RosterEntryCode, type RosterWeek } from '@contract';
import { Avatar } from '../../components/ui/Avatar';
import { Badge } from '../../components/ui/Badge';
import { formatDay } from '../../lib/dates';
import { CoverRow } from './CoverRow';
import { HoursCell } from './HoursCell';
import { RosterCell } from './RosterCell';
import styles from './Roster.module.css';

export interface GridProps {
  week: RosterWeek;
  /** Keys of cells being saved: `${trainerId}:${date}`. */
  busyCells?: Set<string>;
  /** Client-side filters (display only). */
  trainerFilter?: string;
  shiftFilter?: RosterEntryCode | 'all';
  onSelect?: (trainerId: string, date: string, opener: HTMLButtonElement) => void;
}

export function RosterGrid({
  week,
  busyCells,
  trainerFilter = 'all',
  shiftFilter = 'all',
  onSelect,
}: GridProps) {
  const { t, i18n } = useTranslation();
  const hasShift = (trainerId: string) =>
    shiftFilter === 'all' ||
    week.entries.some((e) => e.trainerId === trainerId && e.shiftCode === shiftFilter);
  const trainers = week.trainers.filter(
    (tr) => (trainerFilter === 'all' || tr.trainerId === trainerFilter) && hasShift(tr.trainerId),
  );
  const shortDates = new Set(week.cover.filter((c) => c.short).map((c) => c.date));
  return (
    <div className={styles.scroll}>
      <table className={styles.grid}>
        <thead>
          <tr>
            <th scope="col" className={`${styles.rowHead} ${styles.headCell}`}>
              {t('roster.trainer')}
            </th>
            {week.dates.map((d) => (
              <th
                key={d}
                scope="col"
                className={`${styles.headCell} ${shortDates.has(d) ? styles.headShort : ''}`}
              >
                {formatDay(d, i18n.language)}
                {shortDates.has(d) && <span className="sr-only"> ({t('roster.cover.short')})</span>}
              </th>
            ))}
            <th scope="col" className={`${styles.headCell} ${styles.hoursHead}`}>
              {t('roster.hours')}
            </th>
          </tr>
        </thead>
        <tbody>
          {trainers.map((tr) => {
            const over = week.flags.some(
              (f) => f.type === 'OVER_48' && f.trainerId === tr.trainerId,
            );
            const noOff = week.flags.some(
              (f) => f.type === 'NO_WEEKLY_OFF' && f.trainerId === tr.trainerId,
            );
            return (
              <tr key={tr.trainerId}>
                <th scope="row" className={styles.rowHead}>
                  <div className={styles.person}>
                    <Avatar name={tr.firstName} size={36} />
                    <div className={styles.personText}>
                      <span className={styles.personName}>{tr.firstName}</span>
                      {(over || noOff) && (
                        <span className={styles.personBadges}>
                          {over && <Badge tone="error">{t('roster.badge.over')}</Badge>}
                          {noOff && <Badge tone="warning">{t('roster.badge.noOff')}</Badge>}
                        </span>
                      )}
                    </div>
                  </div>
                </th>
                {week.dates.map((date) => {
                  const entry = week.entries.find(
                    (e) => e.trainerId === tr.trainerId && e.date === date,
                  );
                  return (
                    <RosterCell
                      key={date}
                      trainerId={tr.trainerId}
                      trainerName={tr.firstName}
                      date={date}
                      entry={entry}
                      dimmed={shiftFilter !== 'all' && entry?.shiftCode !== shiftFilter}
                      busy={busyCells?.has(`${tr.trainerId}:${date}`)}
                      onSelect={onSelect && ((opener) => onSelect(tr.trainerId, date, opener))}
                    />
                  );
                })}
                <HoursCell minutes={tr.minutes} over={over} nearLimit={tr.nearLimit} />
              </tr>
            );
          })}
        </tbody>
        <tfoot>
          {COVER_BLOCKS.map((block) => (
            <CoverRow key={block} block={block} dates={week.dates} cover={week.cover} />
          ))}
        </tfoot>
      </table>
    </div>
  );
}
