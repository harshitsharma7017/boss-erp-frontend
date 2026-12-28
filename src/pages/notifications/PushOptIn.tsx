import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import type { VapidKeyResponse } from '@contract';
import { Button } from '../../components/ui/ui';
import { api } from '../../lib/api';
import { nativePlatform } from '../../lib/nativeSession';
import { enablePush, isPushSupported, needsAddToHome } from '../../lib/push';
import styles from './Notifications.module.css';

/**
 * Opt-in card for push. Nothing is requested until the user taps the button (browsers need a
 * gesture). Hidden when the browser cannot do push or the server has it turned off.
 */
export function PushOptIn() {
  // Inline flag (not NATIVE) so the web build drops the native component and its chunk.
  return import.meta.env.VITE_NATIVE === '1' ? <NativePushOptIn /> : <WebPushOptIn />;
}

function WebPushOptIn() {
  const { t } = useTranslation();
  const supported = isPushSupported();
  const [permission, setPermission] = useState<NotificationPermission | null>(
    supported ? Notification.permission : null,
  );
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const key = useQuery({
    queryKey: ['push', 'key'],
    queryFn: () => api<VapidKeyResponse>('/push/vapid-public-key'),
    enabled: supported,
    staleTime: Infinity,
  });

  if (!supported || !key.data?.enabled || !key.data.publicKey || permission === 'granted') {
    return null;
  }
  const publicKey = key.data.publicKey;

  const onEnable = async () => {
    setBusy(true);
    setFailed(false);
    try {
      setPermission(await enablePush(publicKey));
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className={styles.optIn} aria-labelledby="push-title">
      <h2 id="push-title">{t('push.title')}</h2>
      {permission === 'denied' ? (
        <p>{t('push.denied')}</p>
      ) : needsAddToHome() ? (
        <p>{t('push.iosAddToHome')}</p>
      ) : (
        <>
          <p>{t('push.hint')}</p>
          <Button variant="primary" onClick={onEnable} disabled={busy}>
            {busy ? t('push.working') : t('push.enable')}
          </Button>
        </>
      )}
      {failed && <p role="alert">{t('push.error')}</p>}
    </section>
  );
}

/** The native apps: the OS permission, then the FCM or APNs token goes to the API. */
function NativePushOptIn() {
  const { t } = useTranslation();
  const platform = nativePlatform();
  const [permission, setPermission] = useState<'granted' | 'denied' | 'default' | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const key = useQuery({
    queryKey: ['push', 'key'],
    queryFn: () => api<VapidKeyResponse>('/push/vapid-public-key'),
    staleTime: Infinity,
  });
  useEffect(() => {
    void import('../../native/push')
      .then((m) => m.nativePermission())
      .then(setPermission)
      .catch(() => setPermission('default'));
  }, []);

  if (!platform || !key.data?.native?.[platform] || permission === null) return null;
  if (permission === 'granted') return null;

  const onEnable = async () => {
    setBusy(true);
    setFailed(false);
    try {
      setPermission(await (await import('../../native/push')).enableNativePush());
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className={styles.optIn} aria-labelledby="push-title">
      <h2 id="push-title">{t('push.title')}</h2>
      {permission === 'denied' ? (
        <p>{t('push.denied')}</p>
      ) : (
        <>
          <p>{t('push.hint')}</p>
          <Button variant="primary" onClick={onEnable} disabled={busy}>
            {busy ? t('push.working') : t('push.enable')}
          </Button>
        </>
      )}
      {failed && <p role="alert">{t('push.error')}</p>}
    </section>
  );
}
