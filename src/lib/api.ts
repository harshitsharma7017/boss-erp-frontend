import { API_BASE } from './apiBase';
import { ApiError } from './apiError';
import { gymHeaders } from './gymChoice';
import { NATIVE, nativeHeaders, setSessionToken, withMediaToken } from './nativeSession';

export { API_BASE, ApiError };

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);
/** The only replies whose `token` is a new session (native apps). */
const SESSION_PATHS = new Set(['/auth/login', '/auth/change-password']);

export function readCookie(name: string): string | undefined {
  const match = document.cookie.split('; ').find((part) => part.startsWith(`${name}=`));
  return match ? decodeURIComponent(match.slice(name.length + 1)) : undefined;
}

let csrfListener: ((token: string) => void) | undefined;
/** Called with every CSRF token read (the upload queue keeps a copy for the service worker). */
export function onCsrfToken(fn: ((token: string) => void) | undefined): void {
  csrfListener = fn;
}

export async function csrfToken(): Promise<string> {
  let token = readCookie('csrf');
  if (!token) {
    const res = await fetch(`${API_BASE}/auth/csrf`, { credentials: 'include' });
    token = ((await res.json()) as { csrfToken: string }).csrfToken;
  }
  csrfListener?.(token);
  return token;
}

/**
 * The credential headers for one request. The web app relies on its cookies plus the double-submit
 * CSRF header on writes; the native apps send a bearer token and never use cookies or CSRF.
 */
export async function authHeaders(method: string): Promise<Record<string, string>> {
  // The owner's gym switcher choice rides on every request (none for staff and members).
  if (NATIVE) return { ...nativeHeaders(), ...gymHeaders() };
  return SAFE_METHODS.has(method.toUpperCase())
    ? gymHeaders()
    : { 'X-CSRF-Token': await csrfToken(), ...gymHeaders() };
}

/** Cookies only for the web app; the native apps' requests carry none. */
export const CREDENTIALS: RequestCredentials = NATIVE ? 'omit' : 'include';

/** A GET the inline script in index.html already started (scripts/preloadPlugin.ts). Used once. */
function takeEarly(path: string): Promise<Response | null> | undefined {
  const { __early } = globalThis as { __early?: Record<string, Promise<Response | null>> };
  const reply = __early?.[path];
  if (reply) delete __early[path];
  return reply;
}

export interface ApiOptions {
  method?: string;
  body?: unknown;
}

/**
 * Fetch wrapper: JSON in and out. `path` is relative to the API base (e.g. "/auth/me"). On the web it
 * sends cookies and X-CSRF-Token on writes; in the native apps it sends the bearer session, keeps a
 * new session token from sign-in or a password change, and points image URLs at the API.
 */
export async function api<T>(path: string, { method = 'GET', body }: ApiOptions = {}): Promise<T> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
    ...(await authHeaders(method)),
  };
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  const early = method === 'GET' ? await takeEarly(path) : null;
  const res =
    early ??
    (await fetch(`${API_BASE}${path}`, {
      method,
      headers,
      credentials: CREDENTIALS,
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    }));
  const data: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    const err = (data as { error?: { message?: string; code?: string } } | null)?.error;
    if (NATIVE && res.status === 401) await setSessionToken(null); // expired or revoked
    throw new ApiError(res.status, err?.message ?? res.statusText, err?.code, err);
  }
  if (NATIVE) {
    const token = (data as { token?: unknown } | null)?.token;
    if (typeof token === 'string' && SESSION_PATHS.has(path)) await setSessionToken(token);
    return (await withMediaToken(data)) as T;
  }
  return data as T;
}
