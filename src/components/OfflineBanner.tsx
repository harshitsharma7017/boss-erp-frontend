import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import styles from './Banner.module.css';

export function OfflineBanner() {
  const { t } = useTranslation();
  const [online, setOnline] = useState(() => navigator.onLine);

  useEffect(() => {
    const on = () => setOnline(true);
    const off = () => setOnline(false);
    window.addEventListener('online', on);
    window.addEventListener('offline', off);
    return () => {
      window.removeEventListener('online', on);
      window.removeEventListener('offline', off);
    };
  }, []);

  if (online) return null;
  return (
    <div className={`${styles.banner} ${styles.warning}`} role="status">
      {t('pwa.offline')}
    </div>
  );
}
