// Native build only (loaded by main.tsx when NATIVE). Restores the session before the first render,
// and routes notification taps into the app.
import { Capacitor } from '@capacitor/core';
import { SecureStoragePlugin } from 'capacitor-secure-storage-plugin';
import { initSessionToken, setNativePlatform } from '../lib/nativeSession';
import { listenForTaps, refreshRegistration } from './push';

const TOKEN_KEY = 'boss.session';

export async function bootNative(): Promise<void> {
  const platform = Capacitor.getPlatform();
  setNativePlatform(platform === 'ios' || platform === 'android' ? platform : null);
  // A missing or unreadable entry (e.g. restored from a backup) means signing in again.
  const saved = await SecureStoragePlugin.get({ key: TOKEN_KEY })
    .then(({ value }) => value || null)
    .catch(() => null);
  // Keychain (iOS) and Android Keystore; never plain local storage.
  initSessionToken(saved, async (value) => {
    if (value) await SecureStoragePlugin.set({ key: TOKEN_KEY, value });
    else await SecureStoragePlugin.remove({ key: TOKEN_KEY }).catch(() => undefined);
  });
  await listenForTaps((url) =>
    window.dispatchEvent(new CustomEvent<string>('boss:navigate', { detail: url })),
  );
  if (saved) void refreshRegistration(); // push tokens rotate; re-send it while signed in
}
