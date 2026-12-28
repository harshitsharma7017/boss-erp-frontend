import { csrfToken, onCsrfToken } from '../api';
import { NATIVE } from '../nativeSession';
import { JobStore } from './idb';
import { SYNC_TAG } from './runJob';

interface SyncRegistration extends ServiceWorkerRegistration {
  sync?: { register(tag: string): Promise<void> };
}

/** Chrome (Android and desktop) only; iOS and Firefox keep retrying while the app is open. */
export const backgroundSyncSupported = (): boolean =>
  !NATIVE && // the native apps have no service worker
  typeof navigator !== 'undefined' &&
  'serviceWorker' in navigator &&
  typeof window !== 'undefined' &&
  'SyncManager' in window;

/** Asks the browser to wake the service worker when the network is back. Never throws. */
export async function registerUploadSync(): Promise<boolean> {
  if (!backgroundSyncSupported()) return false;
  try {
    const reg = (await navigator.serviceWorker.ready) as SyncRegistration;
    if (!reg.sync) return false;
    await reg.sync.register(SYNC_TAG);
    return true;
  } catch {
    return false;
  }
}

/**
 * Keeps a copy of the CSRF token in IndexedDB for the service worker, and calls `onChanged` when the
 * service worker reports (message `uploads-changed`) that it ran jobs. Returns a stop function.
 */
export function startBackgroundSync(store: JobStore, onChanged: () => void): () => void {
  if (!backgroundSyncSupported()) return () => {};
  onCsrfToken((token) => void store.setCsrf(token));
  void csrfToken().catch(() => {}); // saves the current token now
  const onMessage = (e: MessageEvent) => {
    if ((e.data as { type?: string } | null)?.type === 'uploads-changed') onChanged();
  };
  navigator.serviceWorker.addEventListener('message', onMessage);
  return () => {
    onCsrfToken(undefined);
    navigator.serviceWorker.removeEventListener('message', onMessage);
  };
}
