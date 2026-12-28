import { useCallback, useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import type { ScanResult } from '@contract';
import { QrCode } from 'lucide-react';
import { CameraProblemAlert, QrViewport } from '../../components/qr/QrViewport';
import { useQrScanner } from '../../components/qr/useQrScanner';
import { Page } from '../../components/ui/Page';
import { Button } from '../../components/ui/ui';
import { ApiError, api } from '../../lib/api';
import { formatSegments } from '../../lib/dates';
import { useShiftName } from '../../lib/shiftCatalog';
import { useOnline } from '../../lib/useOnline';
import styles from './Scan.module.css';
import { ScanHero } from '../../components/qr/ScanHero';

type Phase = 'idle' | 'submitting' | 'result';

/** T4: check in by scanning the gym QR code. Scans are never queued offline. */
export function Scan() {
  const { t } = useTranslation();
  const shiftName = useShiftName();
  const queryClient = useQueryClient();
  const online = useOnline();
  const busy = useRef(false);
  const [phase, setPhase] = useState<Phase>('idle');

  const scan = useMutation({
    mutationFn: (qr: string) =>
      api<ScanResult>('/attendance/scan', { method: 'POST', body: { qr } }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['attendance'] }),
    onSettled: () => {
      busy.current = false;
      setPhase('result');
    },
  });

  const submit = useCallback(
    async (qr: string) => {
      if (busy.current) return;
      busy.current = true;
      setPhase('submitting');
      await scan.mutateAsync(qr).catch(() => undefined);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [scan.mutateAsync],
  );
  const camera = useQrScanner(submit);

  function start() {
    scan.reset();
    setPhase('idle');
    void camera.start();
  }

  const result = scan.data;
  const errorCode = scan.error instanceof ApiError ? scan.error.code : undefined;

  return (
    <Page title={t('scan.title')}>
      {!online && <p role="status">{t('scan.offline')}</p>}
      {!camera.scanning && phase === 'idle' && (
        <ScanHero id="scan-hero" title={t('scan.heroTitle')} hint={t('scan.heroHint')} />
      )}

      <QrViewport
        videoRef={camera.videoRef}
        scanning={camera.scanning}
        scanningText={t('scan.scanning')}
        stopText={t('scan.stop')}
        onStop={camera.stop}
      />

      {camera.problem && <CameraProblemAlert problem={camera.problem} />}

      <div aria-live="polite" className={styles.live}>
        {phase === 'submitting' && <p>{t('scan.submitting')}</p>}
        {phase === 'result' && result && (
          <div className={result.attendance.status === 'late' ? styles.late : styles.ok}>
            <strong>
              {result.attendance.status === 'late'
                ? t('scan.late', { count: result.attendance.lateMinutes })
                : t('scan.onTime')}
            </strong>
            <span>
              {t('scan.shiftLine', {
                shift: shiftName(result.shiftCode),
                times: formatSegments([result.attendance]),
              })}
            </span>
            {result.alreadyRecorded && <span>{t('scan.already')}</span>}
          </div>
        )}
        {phase === 'result' && scan.isError && (
          <p className={styles.error}>{t([`scan.errors.${errorCode}`, 'scan.errors.generic'])}</p>
        )}
      </div>

      {!camera.scanning && phase !== 'submitting' && (
        <Button
          variant="primary"
          icon={QrCode}
          className={styles.start}
          onClick={start}
          disabled={!online}
        >
          {phase === 'result' ? t('scan.again') : t('scan.start')}
        </Button>
      )}
    </Page>
  );
}
