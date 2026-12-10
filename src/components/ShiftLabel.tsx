import { useTranslation } from 'react-i18next';
import type { RosterEntryCode, Segment } from '@contract';
import { formatSegments } from '../lib/dates';
import styles from './ShiftLabel.module.css';

/** Colour plus a text name and times, so colour is never the only signal. null code = unassigned. */
export function ShiftLabel({
  code,
  segments = [],
}: {
  code: RosterEntryCode | null;
  segments?: Segment[];
}) {
  const { t } = useTranslation();
  return (
    <span className={`${styles.label} ${styles[code ?? 'NONE']}`}>
      <span className={styles.name}>{code ? t(`shift.${code}`) : t('roster.unassigned')}</span>
      {segments.length > 0 && <span className={styles.times}>{formatSegments(segments)}</span>}
    </span>
  );
}
