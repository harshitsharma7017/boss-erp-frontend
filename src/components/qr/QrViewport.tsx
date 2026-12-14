import type { RefObject } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '../ui/ui';
import type { CameraProblem } from './useQrScanner';
import styles from './Qr.module.css';

const platform = (): 'ios' | 'android' | 'other' =>
  /iPhone|iPad|iPod/.test(navigator.userAgent)
    ? 'ios'
    : /Android/.test(navigator.userAgent)
      ? 'android'
      : 'other';

/** The camera view with its reticle and a Stop button; hidden while not scanning. */
export function QrViewport({
  videoRef,
  scanning,
  scanningText,
  stopText,
  onStop,
}: {
  videoRef: RefObject<HTMLVideoElement | null>;
  scanning: boolean;
  scanningText: string;
  stopText: string;
  onStop: () => void;
}) {
  return (
    <div className={styles.viewport} hidden={!scanning}>
      <div className={styles.frame}>
        <video ref={videoRef} className={styles.video} playsInline muted />
        <span className={styles.reticle} aria-hidden="true" />
      </div>
      <p>{scanningText}</p>
      <Button onClick={onStop}>{stopText}</Button>
    </div>
  );
}

/** Names the camera problem and, when blocked, how to allow it on this phone (P-05). */
export function CameraProblemAlert({ problem }: { problem: CameraProblem }) {
  const { t } = useTranslation();
  return (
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
  );
}
