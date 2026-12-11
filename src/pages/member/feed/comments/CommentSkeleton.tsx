import { useTranslation } from 'react-i18next';
import styles from './Comments.module.css';

export function Skeleton({ rows = 3 }: { rows?: number }) {
  const { t } = useTranslation();
  return (
    <div className={styles.skel} role="status" aria-label={t('app.loading')}>
      {Array.from({ length: rows }, (_, i) => (
        <span key={i} className={styles.skelRow} />
      ))}
    </div>
  );
}
