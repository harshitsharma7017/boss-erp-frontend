/// <reference lib="webworker" />
import { clientsClaim } from 'workbox-core';
import {
  cleanupOutdatedCaches,
  createHandlerBoundToURL,
  precacheAndRoute,
} from 'workbox-precaching';
import { NavigationRoute, registerRoute } from 'workbox-routing';
import { focusExisting, parsePush } from './sw-handlers';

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
