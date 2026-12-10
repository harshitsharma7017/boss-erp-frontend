import { useTranslation } from 'react-i18next';
import { COVER_BLOCKS, type RosterWeek } from '@contract';
import { ShiftLabel } from '../../components/ShiftLabel';
import { useShiftName } from '../../lib/shiftCatalog';
import { Avatar } from '../../components/ui/ui';
import { formatDay, formatHours, todayIst } from '../../lib/dates';
import styles from './Roster.module.css';

/** Phone roster: a day strip, the cover for that day and one row per trainer. */
export function RosterDayView({
  week,
  date,
  onDate,
  busyCells,
  onSelect,
}: {
  week: RosterWeek;
  date: string;
  onDate: (date: string) => void;
  busyCells?: Set<string>;
  onSelect?: (trainerId: string, date: string) => void;
}) {
  const { t, i18n } = useTranslation();
  const shiftName = useShiftName();
  const today = todayIst();
  return (
    <>
      <div className={`${styles.card}`} style={{ borderRadius: 'var(--radius-card)' }}>
        <div className={styles.days} role="group" aria-label={t('roster.pickDay')}>
          {week.dates.map((d) => {
            const [wd, num] = formatDay(d, i18n.language).split(' ');
            return (
              <button
                key={d}
                type="button"
                className={styles.dayBtn}
                aria-pressed={d === date}
                aria-label={
                  formatDay(d, i18n.language, 'long') +
                  (d === today ? ` (${t('roster.today')})` : '')
                }
                onClick={() => onDate(d)}
              >
                <span aria-hidden="true">{wd}</span>
                <strong aria-hidden="true">{num}</strong>
              </button>
            );
          })}
        </div>
      </div>

      <div className={styles.dayCover}>
        {COVER_BLOCKS.map((block) => {
          const cell = week.cover.find((c) => c.date === date && c.block === block);
          return (
            <div
              key={block}
              id={`cover-${date}-${block}`}
              tabIndex={-1}
              className={cell?.short ? styles.dayCoverShort : undefined}
            >
              <span>
                {t('roster.cover.title')}: {t(`roster.cover.${block}`)}
              </span>
              {cell && (
                <strong>
                  {t('roster.cover.label', { required: cell.required, onFloor: cell.onFloor })}
                  {cell.short && ` · ${t('roster.cover.short')}`}
                </strong>
              )}
            </div>
          );
        })}
      </div>

      <ul className={styles.dayList}>
        {week.trainers.map((tr) => {
          const entry = week.entries.find((e) => e.trainerId === tr.trainerId && e.date === date);
          const busy = busyCells?.has(`${tr.trainerId}:${date}`);
          const body = (
            <>
              <Avatar name={tr.firstName} large />
              <span className={styles.dayName}>
                {tr.firstName}
                <small>{t('roster.hoursThisWeek', { hours: formatHours(tr.minutes) })}</small>
              </span>
              <ShiftLabel code={entry?.shiftCode ?? null} segments={entry?.segments} />
            </>
          );
          const id = `cell-${tr.trainerId}-${date}`;
          const cls = `${styles.dayRow} ${entry ? '' : styles.dayRowGap}`;
          return (
            <li key={tr.trainerId}>
              {onSelect ? (
                <button
                  type="button"
                  id={id}
                  className={cls}
                  aria-busy={busy || undefined}
                  aria-label={`${tr.firstName}, ${formatDay(date, i18n.language)}: ${entry ? shiftName(entry.shiftCode) : t('roster.unassigned')}`}
                  onClick={() => onSelect(tr.trainerId, date)}
                >
                  {body}
                </button>
              ) : (
                <div id={id} tabIndex={-1} className={cls} aria-busy={busy || undefined}>
                  {body}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </>
  );
}
