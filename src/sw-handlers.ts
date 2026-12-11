// Pure helpers for the service worker (src/sw.ts), kept separate so they can be unit tested.

export interface PushPayload {
  title: string;
  body: string;
  url: string;
  tag: string;
}

/** Reads the JSON the API sends; falls back to a generic message for anything else. */
export function parsePush(raw: string | null | undefined): PushPayload {
  const fallback: PushPayload = {
    title: 'BOSS Fitness',
    body: 'You have a new notification.',
    url: '/',
    tag: 'boss',
  };
  if (!raw) return fallback;
  try {
    const data = JSON.parse(raw) as Partial<PushPayload>;
    return {
      title: typeof data.title === 'string' ? data.title : fallback.title,
      body: typeof data.body === 'string' ? data.body : fallback.body,
      url: typeof data.url === 'string' && data.url.startsWith('/') ? data.url : fallback.url,
      tag: typeof data.tag === 'string' ? data.tag : fallback.tag,
    };
  } catch {
    return fallback;
  }
}

export interface ClientLike {
  url: string;
  focus(): Promise<unknown>;
  navigate?(url: string): Promise<unknown>;
}

/** Focus an open app window and send it to `url`, or return false so the caller opens a new one. */
export async function focusExisting(clients: ClientLike[], url: string): Promise<boolean> {
  const client = clients[0];
  if (!client) return false;
  if (client.navigate && new URL(client.url).pathname !== url) await client.navigate(url);
  await client.focus();
  return true;
}

export const MEDIA_CACHE = 'boss-media';

/** Immutable same-origin uploaded images (`/media/u/...`); everything else bypasses the media cache. */
export function isMediaImage(url: URL, origin: string, destination: string): boolean {
  return url.origin === origin && url.pathname.startsWith('/media/u/') && destination === 'image';
}
