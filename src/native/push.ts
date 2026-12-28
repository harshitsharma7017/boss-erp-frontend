// Native build only. Push through the OS: FCM on Android, APNs on iOS. The token is sent to the API
// (PUT /push/devices) and removed again on sign-out.
import { PushNotifications } from '@capacitor/push-notifications';
import { api } from '../lib/api';
import { nativePlatform } from '../lib/nativeSession';

const STORED = 'boss.pushToken';

export type NativePermission = 'granted' | 'denied' | 'default';

export async function nativePermission(): Promise<NativePermission> {
  const { receive } = await PushNotifications.checkPermissions();
  return receive === 'granted' ? 'granted' : receive === 'denied' ? 'denied' : 'default';
}

/** Registers with the OS and resolves once the token is stored by the API. */
function register(): Promise<void> {
  return new Promise((resolve, reject) => {
    const handles: Promise<{ remove: () => Promise<void> }>[] = [];
    const done = () => handles.forEach((h) => void h.then((x) => x.remove()));
    handles.push(
      PushNotifications.addListener('registration', ({ value }) => {
        done();
        const platform = nativePlatform();
        if (!platform) return reject(new Error('unknown platform'));
        api('/push/devices', { method: 'PUT', body: { platform, token: value } })
          .then(() => {
            localStorage.setItem(STORED, value); // not a secret: it only lets the API reach this phone
            resolve();
          })
          .catch(reject);
      }),
      PushNotifications.addListener('registrationError', ({ error }) => {
        done();
        reject(new Error(error));
      }),
    );
    void PushNotifications.register().catch((err: unknown) => {
      done();
      reject(err instanceof Error ? err : new Error(String(err)));
    });
  });
}

/** Asks for permission (only after a tap) and registers this phone. */
export async function enableNativePush(): Promise<NativePermission> {
  let { receive } = await PushNotifications.checkPermissions();
  if (receive !== 'granted' && receive !== 'denied') {
    receive = (await PushNotifications.requestPermissions()).receive;
  }
  if (receive !== 'granted') return receive === 'denied' ? 'denied' : 'default';
  await register();
  return 'granted';
}

/** At start-up while signed in: re-send the (possibly rotated) token. Never throws. */
export async function refreshRegistration(): Promise<void> {
  try {
    if ((await nativePermission()) === 'granted') await register();
  } catch {
    // The opt-in card offers it again.
  }
}

/** On sign-out: the API forgets this phone. Never throws. */
export async function disableNativePush(): Promise<void> {
  const token = localStorage.getItem(STORED);
  if (!token) return;
  try {
    await api('/push/devices', { method: 'DELETE', body: { token } });
  } catch {
    // Signing out must not fail because push cleanup did.
  }
  localStorage.removeItem(STORED);
}

/** A tap on a notification opens its link, if it is a path inside the app. */
export async function listenForTaps(navigate: (url: string) => void): Promise<void> {
  await PushNotifications.addListener('pushNotificationActionPerformed', ({ notification }) => {
    const url = (notification.data as { url?: unknown } | undefined)?.url;
    if (typeof url === 'string' && url.startsWith('/') && !url.startsWith('//')) navigate(url);
  });
}
