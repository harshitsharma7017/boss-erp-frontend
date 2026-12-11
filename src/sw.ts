/// <reference lib="webworker" />
import { clientsClaim } from 'workbox-core';
import {
  cleanupOutdatedCaches,
  createHandlerBoundToURL,
  precacheAndRoute,
} from 'workbox-precaching';
import { CacheableResponsePlugin } from 'workbox-cacheable-response';
import { ExpirationPlugin } from 'workbox-expiration';
import { NavigationRoute, registerRoute } from 'workbox-routing';
import { CacheFirst } from 'workbox-strategies';
import { SYNC_TAG } from './lib/uploads/runJob';
import { runPendingUploads } from './lib/uploads/swSync';
import { focusExisting, isMediaImage, MEDIA_CACHE, parsePush } from './sw-handlers';

declare const self: ServiceWorkerGlobalScope;

// App shell and static files are precached. Navigations fall back to the precached shell
// (index.html), which renders the offline state; API and media are never intercepted.
precacheAndRoute(self.__WB_MANIFEST);
cleanupOutdatedCaches();
registerRoute(
  new NavigationRoute(createHandlerBoundToURL('index.html'), {
    denylist: [/^\/api\//, /^\/media\//],
  }),
);

// Uploaded images have immutable keys, so CacheFirst is safe. Only 200s are cached (no opaque, no 401).
registerRoute(
  ({ url, request }) => isMediaImage(url, self.location.origin, request.destination),
  new CacheFirst({
    cacheName: MEDIA_CACHE,
    plugins: [
      new CacheableResponsePlugin({ statuses: [200] }),
      new ExpirationPlugin({
        maxEntries: 400,
        maxAgeSeconds: 7 * 24 * 3600,
        purgeOnQuotaError: true,
      }),
    ],
  }),
);

void self.skipWaiting();
clientsClaim();

self.addEventListener('push', (event) => {
  const { title, body, url, tag } = parsePush(event.data?.text());
  event.waitUntil(self.registration.showNotification(title, { body, tag, data: { url } }));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = (event.notification.data as { url?: string } | null)?.url ?? '/';
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      if (!(await focusExisting(windows as unknown as Parameters<typeof focusExisting>[0], url))) {
        await self.clients.openWindow(url);
      }
    })(),
  );
});

// Background Sync: finish queued photo uploads while the app is closed (Chrome only).
interface SyncEvent extends ExtendableEvent {
  tag: string;
}
self.addEventListener('sync', (e) => {
  const event = e as SyncEvent;
  if (event.tag !== SYNC_TAG) return;
  event.waitUntil(
    runPendingUploads({
      notify: async () => {
        const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
        for (const w of windows) w.postMessage({ type: 'uploads-changed' });
      },
    }),
  );
});
