import { useTranslation } from 'react-i18next';
import type { CSSProperties } from 'react';
import type { RosterEntryCode, Segment } from '@contract';
import { formatSegments } from '../lib/dates';
import { SHIFT_COLOR_HEX, useShiftColor, useShiftName } from '../lib/shiftCatalog';
import styles from './ShiftLabel.module.css';

const BUILT_IN = ['MORNING', 'EVENING', 'SPLIT', 'OFF', 'CUSTOM'];

/** Colour plus a text name and times, so colour is never the only signal. null code = unassigned. */
export function ShiftLabel({
  code,
  segments = [],
}: {
  code: RosterEntryCode | null;
  segments?: Segment[];
}) {
  const { t } = useTranslation();
  const nameOf = useShiftName();
  const colorOf = useShiftColor();
  const color = code && !BUILT_IN.includes(code) ? colorOf(code) : null;
  const cls = !code ? 'NONE' : BUILT_IN.includes(code) ? code : color ? 'OWN' : 'CUSTOM';
  const style = color ? ({ '--c': SHIFT_COLOR_HEX[color] } as CSSProperties) : undefined;
  return (
    <span className={`${styles.label} ${styles[cls]}`} style={style}>
      <span className={styles.name}>{code ? nameOf(code) : t('roster.unassigned')}</span>
      {segments.length > 0 && <span className={styles.times}>{formatSegments(segments)}</span>}
    </span>
  );
}
