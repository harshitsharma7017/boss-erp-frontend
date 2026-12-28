import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { NATIVE } from '../lib/nativeSession';
import { useInstallPrompt } from '../lib/useInstallPrompt';
import styles from './Banner.module.css';

const DISMISS_KEY = 'installBannerDismissed';

export function InstallBanner() {
  const { t } = useTranslation();
  const { installed, canPrompt, showIosSteps, promptInstall } = useInstallPrompt();
  const [dismissed, setDismissed] = useState(() => localStorage.getItem(DISMISS_KEY) === '1');

  if (NATIVE || installed || dismissed || (!canPrompt && !showIosSteps)) return null;

  const dismiss = () => {
    localStorage.setItem(DISMISS_KEY, '1');
    setDismissed(true);
  };

  return (
    <div className={styles.banner} role="region" aria-label={t('pwa.install')}>
      <div className={styles.text}>
        <strong>{t('pwa.install')}</strong>
        {showIosSteps && <div>{t('pwa.iosSteps')}</div>}
      </div>
      {canPrompt && (
        <button type="button" className={styles.primary} onClick={() => void promptInstall()}>
          {t('pwa.installCta')}
        </button>
      )}
      <button type="button" className={styles.secondary} onClick={dismiss}>
        {t('pwa.dismiss')}
      </button>
    </div>
  );
}
