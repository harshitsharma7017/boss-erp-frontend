export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly code?: string,
    /** Extra machine-readable fields from the error body, e.g. { reason } on 415 and 403. */
    public readonly details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

/** Base URL of the API. "/api" works with the dev proxy or a reverse proxy; set a full URL for a sibling subdomain. */
export const API_BASE = (import.meta.env.VITE_API_BASE_URL ?? '/api').replace(/\/+$/, '');

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

export function readCookie(name: string): string | undefined {
  const match = document.cookie.split('; ').find((part) => part.startsWith(`${name}=`));
  return match ? decodeURIComponent(match.slice(name.length + 1)) : undefined;
}

export async function csrfToken(): Promise<string> {
  const existing = readCookie('csrf');
  if (existing) return existing;
  const res = await fetch(`${API_BASE}/auth/csrf`, { credentials: 'include' });
  const body = (await res.json()) as { csrfToken: string };
  return body.csrfToken;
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
