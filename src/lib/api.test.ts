import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError, api } from './api';

afterEach(() => {
  vi.unstubAllGlobals();
  document.cookie = 'csrf=; expires=Thu, 01 Jan 1970 00:00:00 GMT';
});

const ok = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

describe('api()', () => {
  it('includes credentials and sends X-CSRF-Token from the cookie on writes', async () => {
    document.cookie = 'csrf=abc123';
    const fetchMock = vi.fn(async () => ok({ ok: true }));
    vi.stubGlobal('fetch', fetchMock);
    await api('/api/things', { method: 'POST', body: { a: 1 } });
    const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(init.credentials).toBe('include');
    expect((init.headers as Record<string, string>)['X-CSRF-Token']).toBe('abc123');
  });

  it('does not send the token on GET', async () => {
    document.cookie = 'csrf=abc123';
    const fetchMock = vi.fn(async () => ok({}));
    vi.stubGlobal('fetch', fetchMock);
    await api('/api/things');
    const [, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect((init.headers as Record<string, string>)['X-CSRF-Token']).toBeUndefined();
  });

  it('fetches a token first when the cookie is missing', async () => {
    const fetchMock = vi.fn(async (url: string) =>
      url === '/api/auth/csrf' ? ok({ csrfToken: 'fresh' }) : ok({}),
    );
    vi.stubGlobal('fetch', fetchMock);
    await api('/api/things', { method: 'DELETE' });
    const [, init] = fetchMock.mock.calls[1] as unknown as [string, RequestInit];
    expect((init.headers as Record<string, string>)['X-CSRF-Token']).toBe('fresh');
  });

  it('throws ApiError with status and server message', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ok({ error: { message: 'Nope', code: 'x' } }, 403)),
    );
    await expect(api('/api/things')).rejects.toMatchObject({ status: 403, message: 'Nope' });
    await expect(api('/api/things')).rejects.toBeInstanceOf(ApiError);
  });
});
