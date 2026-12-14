import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { LogOut } from 'lucide-react';
import { LinkButton } from '../../components/ui/ui';
import { useDeskQr } from '../attendance/memberCheckInQueries';
import styles from './CheckInDisplay.module.css';

/**
 * The desk kiosk (owner and admin): a rotating member check-in code, full screen, no app chrome.
 * The code changes every 30 s and is fetched again every 20 s; when it is stale we say so.
 */
export function CheckInDisplayPage() {
  const { t } = useTranslation();
  const qr = useDeskQr();
  const [now, setNow] = useState(Date.now);
  const [wakeLock, setWakeLock] = useState(false);

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 5000);
    return () => clearInterval(id);
  }, []);

  // Keep the screen on where the browser allows it; otherwise show a hint.
  useEffect(() => {
    if (!('wakeLock' in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    const take = () =>
      navigator.wakeLock
        .request('screen')
        .then((l) => ((lock = l), setWakeLock(true)))
        .catch(() => setWakeLock(false));
    void take();
    const onVisible = () => document.visibilityState === 'visible' && void take();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      void lock?.release();
    };
  }, []);

  const stale = !qr.data || now > Date.parse(qr.data.expiresAt);
  return (
    <main className={styles.kiosk}>
      <img className={styles.logo} src="/logo.svg" alt="" width={48} height={48} />
      <p className={styles.brand}>BOSS Fitness</p>
      <h1 className={styles.title}>{t('kiosk.title')}</h1>
      <div className={styles.tile}>
        {qr.data && (
          <img
            className={styles.qr}
            alt={t('kiosk.qrAlt')}
            src={`data:image/svg+xml;utf8,${encodeURIComponent(qr.data.svg)}`}
          />
        )}
      </div>
      <p className={styles.hint}>{stale ? t('kiosk.reconnecting') : t('kiosk.hint')}</p>
      {!wakeLock && <p className={styles.muted}>{t('kiosk.keepOn')}</p>}
      <LinkButton to="/admin/attendance?tab=members" icon={LogOut} size="sm">
        {t('kiosk.exit')}
      </LinkButton>
    </main>
  );
}
