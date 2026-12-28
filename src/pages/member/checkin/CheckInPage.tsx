import { useCallback, useRef, useState } from 'react';
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { QrCode, ScanLine } from 'lucide-react';
import { CameraProblemAlert, QrViewport } from '../../../components/qr/QrViewport';
import { useQrScanner } from '../../../components/qr/useQrScanner';
import { Page } from '../../../components/ui/Page';
import { Button } from '../../../components/ui/ui';
import { ApiError } from '../../../lib/api';
import { useOnline } from '../../../lib/useOnline';
import { useCheckIn } from './checkInQueries';
import styles from './CheckIn.module.css';

const clock12 = (iso: string, lang: string) =>
  new Intl.DateTimeFormat(lang, {
    timeZone: 'Asia/Kolkata',
    hour: 'numeric',
    minute: '2-digit',
    hourCycle: 'h12',
  }).format(new Date(iso));

/** Member check-in: scan the rotating code on the front-desk screen. Never queued offline. */
export default function CheckInPage() {
  const { t, i18n } = useTranslation();
  const online = useOnline();
  const checkIn = useCheckIn();
  const busy = useRef(false);
  const [phase, setPhase] = useState<'idle' | 'submitting' | 'result'>('idle');

  const submit = useCallback(
    async (qr: string) => {
      if (busy.current) return;
      busy.current = true;
      setPhase('submitting');
      await checkIn.mutateAsync(qr).catch(() => undefined);
      busy.current = false;
      setPhase('result');
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [checkIn.mutateAsync],
  );
  const camera = useQrScanner(submit);
  const result = checkIn.data;
  const code = checkIn.error instanceof ApiError ? checkIn.error.code : undefined;

  return (
    <Page title={t('checkIn.title')}>
      <div className={styles.stack}>
        {!online && <p role="status">{t('checkIn.offline')}</p>}
        {!camera.scanning && phase !== 'result' && (
          <section className={styles.hero} aria-labelledby="checkin-hero">
            <span className={styles.frame} aria-hidden="true">
              <QrCode size={56} strokeWidth={1.5} />
            </span>
            <h2 id="checkin-hero" className={styles.heroTitle}>
              {t('checkIn.heroTitle')}
            </h2>
            <p className={styles.heroHint}>{t('checkIn.heroHint')}</p>
          </section>
        )}
        <QrViewport
          videoRef={camera.videoRef}
          scanning={camera.scanning}
          scanningText={t('checkIn.scanning')}
          stopText={t('checkIn.stop')}
          onStop={camera.stop}
        />
        {camera.problem && <CameraProblemAlert problem={camera.problem} />}

        <div aria-live="polite" className={styles.live}>
          {phase === 'submitting' && <p>{t('checkIn.submitting')}</p>}
          {phase === 'result' && result && (
            <div className={styles.ok}>
              <strong>
                {result.alreadyCheckedIn
                  ? t('checkIn.already', { time: clock12(result.checkIn.at, i18n.language) })
                  : t('checkIn.done', { time: clock12(result.checkIn.at, i18n.language) })}
              </strong>
              <span>{t('checkIn.streakLine', { count: result.streak.current })}</span>
            </div>
          )}
          {phase === 'result' && checkIn.isError && (
            <p className={styles.error}>
              {t([`checkIn.errors.${code}`, 'checkIn.errors.generic'])}
            </p>
          )}
        </div>

        {!camera.scanning && phase !== 'submitting' && (
          <Button
            variant="primary"
            icon={ScanLine}
            className={styles.start}
            disabled={!online}
            onClick={() => {
              checkIn.reset();
              setPhase('idle');
              void camera.start();
            }}
          >
            {phase === 'result' ? t('checkIn.again') : t('checkIn.start')}
          </Button>
        )}
        <Link to="/member/pass" className={styles.passLink}>
          {t('preview.link.entryPass')}
        </Link>
      </div>
    </Page>
  );
}
