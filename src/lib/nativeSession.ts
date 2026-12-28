// The native apps' session (Capacitor build only). No Capacitor imports here: the web build keeps this
// file, but NATIVE is a compile-time constant there, so every native branch is dropped.
import { API_BASE } from './apiBase';

/** True only in the Capacitor build (`VITE_NATIVE=1`). */
export const NATIVE = import.meta.env.VITE_NATIVE === '1';

let token: string | null = null;
let save: (value: string | null) => Promise<void> = async () => {};

/** Called once at start-up by the native boot code with the token read from secure storage. */
export function initSessionToken(initial: string | null, persist: typeof save): void {
  token = initial;
  save = persist;
}

export const sessionToken = (): string | null => token;

let platform: 'android' | 'ios' | null = null;
export const setNativePlatform = (value: typeof platform) => void (platform = value);
/** 'android' or 'ios' in the native build, null on the web. */
export const nativePlatform = () => platform;

/** Keeps the bearer session (sign-in, password change) or forgets it (sign-out, rejected token). */
export async function setSessionToken(value: string | null): Promise<void> {
  if (value === token) return;
  token = value;
  media = null;
  await save(value);
}

/** Headers that identify a native request: the native marker and, when signed in, the bearer. */
export function nativeHeaders(): Record<string, string> {
  return { 'X-Boss-Client': 'native', ...(token ? { Authorization: `Bearer ${token}` } : {}) };
}

// ---- Photos --------------------------------------------------------------------------------------
// Stored images are served from /media/u and need a signed-in user. An <img> cannot send the bearer,
// so native image URLs carry a 24-hour media token (?mt=) and the API's full origin.

const API_ORIGIN = (() => {
  try {
    return new URL(API_BASE).origin;
  } catch {
    return '';
  }
})();
const MEDIA_PATH = '/media/u/';
const REFRESH_BEFORE_MS = 6 * 60 * 60 * 1000;
let media: { token: string; until: number } | null = null;
let pending: Promise<string | null> | null = null;

async function mediaToken(): Promise<string | null> {
  if (!token) return null;
  if (media && Date.now() < media.until - REFRESH_BEFORE_MS) return media.token;
  pending ??= (async () => {
    try {
      const res = await fetch(`${API_BASE}/auth/media-token`, {
        headers: { Accept: 'application/json', ...nativeHeaders() },
      });
      if (!res.ok) return null;
      const body = (await res.json()) as { token: string; expiresAt: string };
      media = { token: body.token, until: Date.parse(body.expiresAt) };
      return media.token;
    } catch {
      return null;
    } finally {
      pending = null;
    }
  })();
  return pending;
}

const isMediaUrl = (s: string) =>
  s.startsWith(MEDIA_PATH) || (API_ORIGIN !== '' && s.startsWith(`${API_ORIGIN}${MEDIA_PATH}`));

function rewrite(value: unknown, mt: string): unknown {
  if (typeof value === 'string') {
    if (!isMediaUrl(value)) return value;
    const url = value.startsWith('/') ? `${API_ORIGIN}${value}` : value;
    return `${url}${url.includes('?') ? '&' : '?'}mt=${encodeURIComponent(mt)}`;
  }
  if (Array.isArray(value)) return value.map((v) => rewrite(v, mt));
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, rewrite(v, mt)]));
  }
  return value;
}

/** In the native build, points every stored-image URL in an API response at the API with a media token. */
export async function withMediaToken<T>(data: T): Promise<T> {
  if (!NATIVE || data === null || typeof data !== 'object') return data;
  if (!JSON.stringify(data).includes(MEDIA_PATH)) return data;
  const mt = await mediaToken();
  return mt ? (rewrite(data, mt) as T) : data;
}
