import { useTranslation } from 'react-i18next';
import styles from './Loading.module.css';

export function Loading() {
  const { t } = useTranslation();
  return (
    <p role="status" className={styles.loading}>
      <span className={styles.bar} aria-hidden="true" />
      {t('app.loading')}
    </p>
  );
}
