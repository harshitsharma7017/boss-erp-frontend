import { useTranslation } from 'react-i18next';
import { formatSegments } from '../../lib/dates';
import { useShiftTypes } from '../shift-settings/shiftSettingsQueries';
import styles from './Roster.module.css';

/** Legend with the real configured times from /shift-types. Colour dots sit beside text names. */
export function ShiftLegend() {
  const { t } = useTranslation();
  const types = useShiftTypes().data?.shiftTypes ?? [];
  return (
    <ul className={styles.legend} aria-label={t('roster.legend')}>
      {types
        .filter((s) => s.active)
        .map((s) => (
          <li key={s.code}>
            <span className={`${styles.dot} ${styles[`dot_${s.code}`]}`} aria-hidden="true" />
            {t(`shift.${s.code}`)}
            {s.segments.length > 0 && (
              <span className={`${styles.legendTimes} mono`}> ({formatSegments(s.segments)})</span>
            )}
          </li>
        ))}
    </ul>
  );
}
