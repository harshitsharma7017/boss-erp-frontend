import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { LogOut, ScanLine } from 'lucide-react';
import { Button, LinkButton } from '../../components/ui/ui';
import { CameraProblemAlert, QrViewport } from '../../components/qr/QrViewport';
import { useQrScanner } from '../../components/qr/useQrScanner';
import { ApiError } from '../../lib/apiError';
import { formatDate, formatTime } from '../../lib/dates';
import { usePassScan, useStaffQr } from './staffCodeQueries';
import styles from './StaffCode.module.css';

/**
 * The staff check-in kiosk (owner and admin), full screen: the rotating trainer code, and a scanner for
 * members' entry passes. First names only; nothing else about the member is shown.
 */
export default function StaffCheckInPage() {
  const { t, i18n } = useTranslation('preview');
  const lang = i18n.language;
  const qr = useStaffQr();
  const scan = usePassScan();
  const busy = useRef(false);
  const [now, setNow] = useState(Date.now);

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 5000);
    return () => clearInterval(id);
  }, []);

  const onCode = useCallback(
    async (payload: string) => {
      if (busy.current) return;
      busy.current = true;
      try {
        await scan.mutateAsync(payload);
      } catch {
        // Shown from scan.error below.
      } finally {
        busy.current = false;
      }
    },
    [scan],
  );
  const camera = useQrScanner(onCode);

  const stale = !qr.data || now > Date.parse(qr.data.expiresAt);
  const result = scan.data;
  const err = scan.error;
  const errorText =
    err instanceof ApiError && err.status >= 400 && err.status < 500 && err.status !== 401
      ? err.message
      : t('staffCode.scanError');

  return (
    <main className={styles.kiosk}>
      <img className={styles.logo} src="/logo.svg" alt="" width={48} height={48} />
      <p className={styles.brand}>BOSS Fitness</p>
      <h1 className={styles.title}>{t('staffCode.title')}</h1>
      <div className={styles.tile}>
        {qr.data && (
          <img
            className={styles.qr}
            alt={t('staffCode.qrAlt')}
            src={`data:image/svg+xml;utf8,${encodeURIComponent(qr.data.svg)}`}
          />
        )}
      </div>
      <p className={styles.hint}>{stale ? t('staffCode.reconnecting') : t('staffCode.hint')}</p>
      <section className={styles.panel} aria-labelledby="pass-panel-title">
        <h2 id="pass-panel-title" className={styles.panelTitle}>
          {t('staffCode.panel')}
        </h2>
        <p className={styles.line}>{t('staffCode.panelHint')}</p>
        <QrViewport
          videoRef={camera.videoRef}
          scanning={camera.scanning}
          scanningText={t('staffCode.scanning')}
          stopText={t('staffCode.stop')}
          onStop={camera.stop}
        />
        {camera.problem && <CameraProblemAlert problem={camera.problem} />}
        <div aria-live="polite">
          {scan.isError && <p role="alert">{errorText}</p>}
          {result && !scan.isPending && (
            <div>
              <p
                className={`${styles.who} ${result.entry === 'allow' ? styles.allowed : styles.denied}`}
              >
                {t(result.entry === 'allow' ? 'staffCode.allowed' : 'staffCode.denied', {
                  name: result.member.firstName,
                })}
              </p>
              {result.reason && (
                <p className={styles.line}>{t(`staffCode.reason.${result.reason}`)}</p>
              )}
              {result.membership && (
                <>
                  <p className={styles.line}>
                    {t('staffCode.plan', {
                      plan: result.membership.planName,
                      mode: result.membership.modeName,
                    })}
                  </p>
                  <p className={styles.line}>
                    {t('staffCode.activeUntil', {
                      date: formatDate(result.membership.endDate, lang),
                    })}
                  </p>
                </>
              )}
              {result.checkIn && (
                <p className={styles.line}>
                  {result.alreadyCheckedIn
                    ? t('staffCode.already')
                    : t('staffCode.checkedIn', { time: formatTime(result.checkIn.at, lang) })}
                </p>
              )}
            </div>
          )}
        </div>
        {!camera.scanning && (
          <div className={styles.buttons}>
            <Button
              variant="primary"
              icon={ScanLine}
              disabled={scan.isPending}
              onClick={() => {
                scan.reset();
                void camera.start();
              }}
            >
              {result || scan.isError ? t('staffCode.scanAgain') : t('staffCode.scan')}
            </Button>
          </div>
        )}
      </section>
      <LinkButton to="/admin/attendance" icon={LogOut} size="sm" className={styles.exit}>
        {t('staffCode.exit')}
      </LinkButton>
    </main>
  );
}
