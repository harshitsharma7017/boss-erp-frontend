import { useTranslation } from 'react-i18next';
import { COVER_BLOCKS, type RosterWeek } from '@contract';
import { formatDay } from '../../lib/dates';
import { CoverRow } from './CoverRow';
import { HoursCell } from './HoursCell';
import { RosterCell } from './RosterCell';
import styles from './Roster.module.css';

export interface GridProps {
  week: RosterWeek;
  /** Keys of cells being saved: `${trainerId}:${date}`. */
  busyCells?: Set<string>;
  onSelect?: (trainerId: string, date: string, opener: HTMLButtonElement) => void;
}

export function RosterGrid({ week, busyCells, onSelect }: GridProps) {
  const { t, i18n } = useTranslation();
  return (
    <div className={styles.scroll}>
      <table className={styles.grid}>
        <thead>
          <tr>
            <th scope="col" className={styles.rowHead}>
              {t('roster.trainer')}
            </th>
            {week.dates.map((d) => (
              <th key={d} scope="col">
                {formatDay(d, i18n.language)}
              </th>
            ))}
            <th scope="col">{t('roster.hours')}</th>
          </tr>
        </thead>
        <tbody>
          {week.trainers.map((tr) => (
            <tr key={tr.trainerId}>
              <th scope="row" className={styles.rowHead}>
                {tr.firstName}
              </th>
              {week.dates.map((date) => (
                <RosterCell
                  key={date}
                  trainerId={tr.trainerId}
                  trainerName={tr.firstName}
                  date={date}
                  entry={week.entries.find((e) => e.trainerId === tr.trainerId && e.date === date)}
                  busy={busyCells?.has(`${tr.trainerId}:${date}`)}
                  onSelect={onSelect && ((opener) => onSelect(tr.trainerId, date, opener))}
                />
              ))}
              <HoursCell
                minutes={tr.minutes}
                over={week.flags.some((f) => f.type === 'OVER_48' && f.trainerId === tr.trainerId)}
                nearLimit={tr.nearLimit}
              />
            </tr>
          ))}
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
