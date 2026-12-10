import { useCallback, useEffect, useRef, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import type { ScanResult } from '@contract';
import { PageBody, PageHeader } from '../../components/ui/PageHeader';
import { ApiError, api } from '../../lib/api';
import { formatSegments } from '../../lib/dates';
import { useOnline } from '../../lib/useOnline';
import styles from './Scan.module.css';

type Phase = 'idle' | 'scanning' | 'submitting' | 'result';
type CameraProblem = 'denied' | 'none' | 'insecure' | 'unsupported' | 'failed';

declare global {
  interface Window {
    /** Present only in builds made with VITE_E2E_HOOKS=true (Playwright). */
    __bossE2E?: { scan: (payload: string) => Promise<void> };
  }
}

const platform = (): 'ios' | 'android' | 'other' =>
  /iPhone|iPad|iPod/.test(navigator.userAgent)
    ? 'ios'
    : /Android/.test(navigator.userAgent)
      ? 'android'
      : 'other';

/**
 * Asks for the camera first so permission problems are named precisely (P-05), then releases it
 * for the QR scanner to open.
 */
async function checkCamera(): Promise<CameraProblem | null> {
  if (!window.isSecureContext) return 'insecure';
  if (!navigator.mediaDevices?.getUserMedia) return 'unsupported';
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: 'environment' },
    });
    stream.getTracks().forEach((track) => track.stop());
    return null;
  } catch (err) {
    const name = (err as { name?: string }).name;
    if (name === 'NotAllowedError' || name === 'SecurityError') return 'denied';
    if (name === 'NotFoundError' || name === 'OverconstrainedError') return 'none';
    return 'failed';
  }
}

/** T4: check in by scanning the gym QR code. Scans are never queued offline. */
export function Scan() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const online = useOnline();
  const videoRef = useRef<HTMLVideoElement>(null);
  const scannerRef = useRef<{ stop(): void; destroy(): void } | null>(null);
  const busy = useRef(false);
  const [phase, setPhase] = useState<Phase>('idle');
  const [problem, setProblem] = useState<CameraProblem | null>(null);

  const scan = useMutation({
    mutationFn: (qr: string) =>
      api<ScanResult>('/attendance/scan', { method: 'POST', body: { qr } }),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['attendance'] }),
    onSettled: () => {
      busy.current = false;
      setPhase('result');
    },
  });

  const stopCamera = useCallback(() => {
    scannerRef.current?.destroy();
    scannerRef.current = null;
  }, []);

  const submit = useCallback(
    async (qr: string) => {
      if (busy.current) return;
      busy.current = true;
      stopCamera();
      setPhase('submitting');
      await scan.mutateAsync(qr).catch(() => undefined);
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [stopCamera, scan.mutateAsync],
  );

  useEffect(() => stopCamera, [stopCamera]);

  // Test hook: only exists in builds with VITE_E2E_HOOKS=true; removed from normal builds.
  useEffect(() => {
    if (import.meta.env.VITE_E2E_HOOKS !== 'true') return;
    window.__bossE2E = { scan: (payload) => submit(payload) };
    return () => {
      delete window.__bossE2E;
    };
  }, [submit]);

  async function start() {
    setProblem(null);
    scan.reset();
    const found = await checkCamera();
    if (found) {
      setProblem(found);
      return;
    }
    setPhase('scanning');
    try {
      const { default: QrScanner } = await import('qr-scanner'); // loaded only when scanning starts
      const video = videoRef.current;
      if (!video) return;
      const scanner = new QrScanner(video, (result) => void submit(result.data), {
        preferredCamera: 'environment',
        returnDetailedScanResult: true,
        highlightScanRegion: true,
      });
      scannerRef.current = scanner;
      await scanner.start();
    } catch {
      stopCamera();
      setPhase('idle');
      setProblem('failed');
    }
  }

  const result = scan.data;
  const errorCode = scan.error instanceof ApiError ? scan.error.code : undefined;

  return (
    <>
      <PageHeader title={t('scan.title')} subtitle={t('scan.hint')} />
      <PageBody>
        <div className={styles.page}>
          {!online && <p role="status">{t('scan.offline')}</p>}

          <div className={styles.viewport} hidden={phase !== 'scanning'}>
            <video ref={videoRef} className={styles.video} playsInline muted />
            <p>{t('scan.scanning')}</p>
            <button
              type="button"
              className={styles.secondary}
              onClick={() => {
                stopCamera();
                setPhase('idle');
              }}
            >
              {t('scan.stop')}
            </button>
          </div>

          {problem && (
            <div role="alert" className={styles.problem}>
              <strong>
                {t(problem === 'denied' ? 'scan.camera.deniedTitle' : `scan.camera.${problem}`)}
              </strong>
              {problem === 'denied' && (
                <p>
                  {t(
                    {
                      ios: 'scan.camera.deniedIos',
                      android: 'scan.camera.deniedAndroid',
                      other: 'scan.camera.deniedOther',
                    }[platform()],
                  )}
                </p>
              )}
            </div>
          )}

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
                    shift: t(`shift.${result.shiftCode}`),
                    times: formatSegments([result.attendance]),
                  })}
                </span>
                {result.alreadyRecorded && <span>{t('scan.already')}</span>}
              </div>
            )}
            {phase === 'result' && scan.isError && (
              <p className={styles.error}>
                {t([`scan.errors.${errorCode}`, 'scan.errors.generic'])}
              </p>
            )}
          </div>

          {(phase === 'idle' || phase === 'result') && (
            <button
              type="button"
              className={styles.primary}
              onClick={() => void start()}
              disabled={!online}
            >
              {phase === 'result' ? t('scan.again') : t('scan.start')}
            </button>
          )}
        </div>
      </PageBody>
    </>
  );
}
