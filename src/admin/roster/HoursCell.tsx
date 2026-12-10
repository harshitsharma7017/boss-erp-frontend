import { useTranslation } from 'react-i18next';
import { formatHours } from '../../lib/dates';
import styles from './Roster.module.css';

/** Shows what the API decided: `over` comes from the OVER_48 flag, `nearLimit` from the API. */
export function HoursCell({
  minutes,
  over,
  nearLimit,
}: {
  minutes: number;
  over: boolean;
  nearLimit: boolean;
}) {
  const { t } = useTranslation();
  const cls = over ? styles.over : nearLimit ? styles.near : '';
  return (
    <td className={`${styles.hours} ${cls}`}>
      {t('roster.hoursValue', { hours: formatHours(minutes) })}
      {over && (
        <span title={t('roster.over')}>
          {' '}
          <span aria-hidden="true">!</span>
          <span className={styles.srOnly}>{t('roster.over')}</span>
        </span>
      )}
      {!over && nearLimit && <span className={styles.nearText}>{t('roster.near')}</span>}
    </td>
  );
}
