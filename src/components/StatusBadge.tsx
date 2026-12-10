import { useTranslation } from 'react-i18next';
import styles from './StatusBadge.module.css';

export type BadgeStatus =
  'pending' | 'approved' | 'declined' | 'cancelled' | 'on_time' | 'late' | 'missed' | 'not_yet';

/** Status as text plus colour, so colour is never the only signal. */
export function StatusBadge({ status }: { status: BadgeStatus }) {
  const { t } = useTranslation();
  return <span className={`${styles.badge} ${styles[status]}`}>{t(`status.${status}`)}</span>;
}
