// Native build only. The ML Kit scanner (Google's code scanner on Android, a camera view on iOS)
// replaces the in-page camera.
import {
  BarcodeFormat,
  BarcodeScanner,
  GoogleBarcodeScannerModuleInstallState,
} from '@capacitor-mlkit/barcode-scanning';
import { Capacitor } from '@capacitor/core';
import type { CameraProblem } from '../components/qr/useQrScanner';

/** Android downloads the scanner module once (Play services); wait for it, at most a minute. */
async function ensureAndroidModule(): Promise<boolean> {
  if ((await BarcodeScanner.isGoogleBarcodeScannerModuleAvailable()).available) return true;
  return new Promise((resolve) => {
    const timer = setTimeout(() => finish(false), 60_000);
    const handle = BarcodeScanner.addListener(
      'googleBarcodeScannerModuleInstallProgress',
      ({ state }) => {
        if (state === GoogleBarcodeScannerModuleInstallState.COMPLETED) finish(true);
        if (
          state === GoogleBarcodeScannerModuleInstallState.FAILED ||
          state === GoogleBarcodeScannerModuleInstallState.CANCELED
        ) {
          finish(false);
        }
      },
    );
    function finish(ok: boolean) {
      clearTimeout(timer);
      void handle.then((h) => h.remove());
      resolve(ok);
    }
    void BarcodeScanner.installGoogleBarcodeScannerModule().catch(() => finish(false));
  });
}

/** One scan. `code` is the QR text; neither field means the user closed the scanner. */
export async function scanNative(): Promise<{ code?: string; problem?: CameraProblem }> {
  try {
    if (!(await BarcodeScanner.isSupported()).supported) return { problem: 'unsupported' };
    if (Capacitor.getPlatform() === 'android') {
      if (!(await ensureAndroidModule())) return { problem: 'failed' };
    } else {
      const { camera } = await BarcodeScanner.requestPermissions();
      if (camera !== 'granted' && camera !== 'limited') return { problem: 'denied' };
    }
    const { barcodes } = await BarcodeScanner.scan({ formats: [BarcodeFormat.QrCode] });
    const code = barcodes[0]?.rawValue;
    return code ? { code } : {};
  } catch (err) {
    return /cancel/i.test(String((err as Error)?.message ?? err)) ? {} : { problem: 'failed' };
  }
}
