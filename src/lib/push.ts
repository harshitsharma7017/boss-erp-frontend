import { api } from './api';

export const isPushSupported = (): boolean =>
  typeof window !== 'undefined' &&
  'serviceWorker' in navigator &&
  'PushManager' in window &&
  'Notification' in window;

const isStandalone = (): boolean =>
  window.matchMedia?.('(display-mode: standalone)').matches ||
  (navigator as { standalone?: boolean }).standalone === true;

/** iPhone only delivers push to an installed (Add to Home Screen) app. */
export const needsAddToHome = (): boolean =>
  /iPhone|iPad|iPod/.test(navigator.userAgent) && !isStandalone();

function toKey(base64: string): Uint8Array<ArrayBuffer> {
  const padded = base64
    .replace(/-/g, '+')
    .replace(/_/g, '/')
    .padEnd(Math.ceil(base64.length / 4) * 4, '=');
  const raw = atob(padded);
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

/** Asks for permission, subscribes this device and registers it with the API. Returns the permission result. */
export async function enablePush(publicKey: string): Promise<NotificationPermission> {
  const permission = await Notification.requestPermission();
  if (permission !== 'granted') return permission;
  const registration = await navigator.serviceWorker.ready;
  const subscription =
    (await registration.pushManager.getSubscription()) ??
    (await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: toKey(publicKey),
    }));
  await api('/push/subscribe', { method: 'POST', body: subscription.toJSON() });
  return permission;
}

/** On sign-out: tell the API to forget this device, then drop the browser subscription. Never throws. */
export async function unsubscribePush(): Promise<void> {
  // Inline flag (not NATIVE) so the web build drops the native chunk.
  if (import.meta.env.VITE_NATIVE === '1')
    return (await import('../native/push')).disableNativePush();
  try {
    if (!isPushSupported()) return;
    const registration = await navigator.serviceWorker.getRegistration();
    const subscription = await registration?.pushManager.getSubscription();
    if (!subscription) return;
    await api('/push/subscribe', { method: 'DELETE', body: { endpoint: subscription.endpoint } });
    await subscription.unsubscribe();
  } catch {
    // Signing out must not fail because push cleanup did.
  }
}
