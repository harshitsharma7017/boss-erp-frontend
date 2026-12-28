import { useCallback, useEffect, useRef, useState } from 'react';

export type CameraProblem = 'denied' | 'none' | 'insecure' | 'unsupported' | 'failed';

declare global {
  interface Window {
    /** Present only in builds made with VITE_E2E_HOOKS=true (Playwright). */
    __bossE2E?: { scan: (payload: string) => Promise<void> };
  }
}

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

/**
 * Camera QR scanning shared by trainer Scan and member Check in. `onCode` gets each decoded payload
 * after the camera stops; it must guard against repeats itself. `qr-scanner` loads only on start.
 */
export function useQrScanner(onCode: (payload: string) => Promise<void>) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const scannerRef = useRef<{ stop(): void; destroy(): void } | null>(null);
  const [scanning, setScanning] = useState(false);
  const [problem, setProblem] = useState<CameraProblem | null>(null);

  const stop = useCallback(() => {
    scannerRef.current?.destroy();
    scannerRef.current = null;
    setScanning(false);
  }, []);

  const detected = useCallback(
    (payload: string) => {
      stop();
      return onCode(payload);
    },
    [stop, onCode],
  );

  useEffect(() => stop, [stop]);

  // Test hook: only exists in builds with VITE_E2E_HOOKS=true; removed from normal builds.
  useEffect(() => {
    if (import.meta.env.VITE_E2E_HOOKS !== 'true') return;
    window.__bossE2E = { scan: detected };
    return () => {
      delete window.__bossE2E;
    };
  }, [detected]);

  async function start() {
    setProblem(null);
    // Inline flag (not NATIVE) so the web build drops the native chunk.
    if (import.meta.env.VITE_NATIVE === '1') {
      // The native scanner opens its own full-screen view and returns one code.
      const { scanNative } = await import('../../native/scanner');
      const result = await scanNative();
      if (result.problem) setProblem(result.problem);
      else if (result.code) await detected(result.code);
      return;
    }
    const found = await checkCamera();
    if (found) {
      setProblem(found);
      return;
    }
    setScanning(true);
    try {
      const { default: QrScanner } = await import('qr-scanner');
      const video = videoRef.current;
      if (!video) return;
      const scanner = new QrScanner(video, (result) => void detected(result.data), {
        preferredCamera: 'environment',
        returnDetailedScanResult: true,
        highlightScanRegion: true,
      });
      scannerRef.current = scanner;
      await scanner.start();
    } catch {
      stop();
      setProblem('failed');
    }
  }

  return { videoRef, scanning, problem, start, stop };
}
