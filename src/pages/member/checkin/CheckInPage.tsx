import { useCallback, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Check, ScanLine } from 'lucide-react';
import { CameraProblemAlert, QrViewport } from '../../../components/qr/QrViewport';
import { useQrScanner } from '../../../components/qr/useQrScanner';
import { Page } from '../../../components/ui/Page';
import { Button, Card } from '../../../components/ui/ui';
import { ApiError } from '../../../lib/api';
import { addDays, formatDate } from '../../../lib/dates';
import { useOnline } from '../../../lib/useOnline';
import { useCheckIn, useMyCheckIns } from './checkInQueries';
import styles from './CheckIn.module.css';

const clock12 = (iso: string, lang: string) =>
  new Intl.DateTimeFormat(lang, {
    timeZone: 'Asia/Kolkata',
    hour: 'numeric',
    minute: '2-digit',
    hourCycle: 'h12',
  }).format(new Date(iso));

/** Five weeks of the member's own check-ins, oldest first. Each day says its state in words. */
function History({ today, dates }: { today: string; dates: string[] }) {
  const { t, i18n } = useTranslation();
  const set = new Set(dates);
  const days = Array.from({ length: 35 }, (_, i) => addDays(today, i - 34));
  return (
    <Card pad as="section" aria-labelledby="history-title" className={styles.history}>
      <h2 id="history-title" className={styles.heading}>
        {t('checkIn.history')}
      </h2>
      <ol className={styles.grid}>
        {days.map((d) => {
          const label = formatDate(d, i18n.language);
          const done = set.has(d);
          return (
            <li key={d} className={done ? styles.done : styles.day}>
              {done && <Check size={14} aria-hidden="true" />}
              <span className="sr-only">
                {done
                  ? t('checkIn.dayChecked', { day: label })
                  : t('checkIn.dayEmpty', { day: label })}
              </span>
            </li>
          );
        })}
      </ol>
    </Card>
  );
}

/** Member check-in: scan the rotating code on the front-desk screen. Never queued offline. */
export default function CheckInPage() {
  const { t, i18n } = useTranslation();
  const online = useOnline();
  const history = useMyCheckIns();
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
    <Page icon={ScanLine} title={t('checkIn.title')} subtitle={t('checkIn.hint')}>
      <div className={styles.stack}>
        {!online && <p role="status">{t('checkIn.offline')}</p>}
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

        {history.data && <History today={history.data.today} dates={history.data.dates} />}
        {history.isError && <p role="alert">{t('checkIn.historyError')}</p>}
      </div>
    </Page>
  );
}
