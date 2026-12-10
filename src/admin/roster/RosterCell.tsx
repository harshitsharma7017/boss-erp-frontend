import { useTranslation } from 'react-i18next';
import type { RosterEntryDto } from '@contract';
import { ShiftLabel } from '../../components/ShiftLabel';
import { useShiftName } from '../../lib/shiftCatalog';
import { formatDay } from '../../lib/dates';
import styles from './Roster.module.css';

export interface RosterCellProps {
  trainerId: string;
  trainerName: string;
  date: string;
  entry: RosterEntryDto | undefined;
  busy?: boolean;
  today?: boolean;
  /** Present only for the owner; admins get read-only cells. */
  onSelect?: (opener: HTMLButtonElement) => void;
}

export function RosterCell({
  trainerId,
  trainerName,
  date,
  entry,
  busy,
  today,
  onSelect,
}: RosterCellProps) {
  const { i18n, t } = useTranslation();
  const shiftName = useShiftName();
  const label = <ShiftLabel code={entry?.shiftCode ?? null} segments={entry?.segments} />;
  const className = styles.cell;
  const id = `cell-${trainerId}-${date}`;
  return (
    <td className={`${styles.td} ${today ? styles.todayCol : ''}`}>
      {onSelect ? (
        <button
          type="button"
          id={id}
          className={className}
          aria-busy={busy || undefined}
          aria-label={`${trainerName}, ${formatDay(date, i18n.language)}: ${entry ? shiftName(entry.shiftCode) : t('roster.unassigned')}`}
          onClick={(e) => onSelect(e.currentTarget)}
        >
          {label}
        </button>
      ) : (
        <div id={id} tabIndex={-1} className={className} aria-busy={busy || undefined}>
          {label}
        </div>
      )}
    </td>
  );
}
