import { useTranslation } from 'react-i18next';
import { savedLanguage } from '../i18n';
import styles from './Banner.module.css';

/** Says so when the saved language could not be loaded at start and the app fell back to English. */
export function LanguageBanner() {
  const { t, i18n } = useTranslation();
  if (savedLanguage() === i18n.language) return null;
  return (
    <div className={`${styles.banner} ${styles.warning}`} role="status">
      <span className={styles.text}>{t('pwa.languageFailed')}</span>
      <button type="button" className={styles.secondary} onClick={() => window.location.reload()}>
        {t('common.retry')}
      </button>
    </div>
  );
}
