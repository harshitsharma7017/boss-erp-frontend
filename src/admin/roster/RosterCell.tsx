import { useTranslation } from 'react-i18next';
import type { RosterEntryDto } from '@contract';
import { ShiftLabel } from '../../components/ShiftLabel';
import { formatDay } from '../../lib/dates';
import styles from './Roster.module.css';

export interface RosterCellProps {
  trainerId: string;
  trainerName: string;
  date: string;
  entry: RosterEntryDto | undefined;
  busy?: boolean;
  /** Dimmed by the shift-type filter (display only). */
  dimmed?: boolean;
  /** Present only for the owner; admins get read-only cells. */
  onSelect?: (opener: HTMLButtonElement) => void;
}

export function RosterCell({
  trainerId,
  trainerName,
  date,
  entry,
  busy,
  dimmed,
  onSelect,
}: RosterCellProps) {
  const { i18n, t } = useTranslation();
  const label = (
    <ShiftLabel
      code={entry?.shiftCode ?? null}
      segments={entry?.segments}
      extra={!entry && onSelect ? t('roster.assign') : undefined}
    />
  );
  const className = `${styles.cell} ${dimmed ? styles.dimmed : ''}`;
  const id = `cell-${trainerId}-${date}`;
  return (
    <td className={styles.td}>
      {onSelect ? (
        <button
          type="button"
          id={id}
          className={className}
          aria-busy={busy || undefined}
          aria-label={`${trainerName}, ${formatDay(date, i18n.language)}: ${entry ? t(`shift.${entry.shiftCode}`) : t('roster.unassigned')}`}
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
