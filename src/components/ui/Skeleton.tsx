import { useTranslation } from 'react-i18next';
import styles from './States.module.css';

/** Loading placeholder blocks; announces "Loading" once to screen readers. */
export function Skeleton({ rows = 3, height = 56 }: { rows?: number; height?: number }) {
  const { t } = useTranslation();
  return (
    <div role="status" className={styles.skeleton}>
      <span className="sr-only">{t('app.loading')}</span>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className={styles.bar} style={{ height }} aria-hidden="true" />
      ))}
    </div>
  );
}
