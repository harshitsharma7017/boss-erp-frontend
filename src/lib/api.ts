import { API_BASE } from './apiBase';
import { ApiError } from './apiError';

export { API_BASE, ApiError };

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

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

export interface ApiOptions {
  method?: string;
  body?: unknown;
}

/** Fetch wrapper: JSON in and out, cookies included, X-CSRF-Token from the csrf cookie on writes. `path` is relative to the API base (e.g. "/auth/me"). */
export async function api<T>(path: string, { method = 'GET', body }: ApiOptions = {}): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (!SAFE_METHODS.has(method.toUpperCase())) headers['X-CSRF-Token'] = await csrfToken();

  const res = await fetch(`${API_BASE}${path}`, {
    method,
    headers,
    credentials: 'include',
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  const data: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    const err = (data as { error?: { message?: string; code?: string } } | null)?.error;
    throw new ApiError(res.status, err?.message ?? res.statusText, err?.code, err);
  }
  return data as T;
}
