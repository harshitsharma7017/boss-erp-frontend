// The native build's request path (NAT-06). NATIVE is read when the module loads, so each test stubs the
// env and imports fresh copies of the modules.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const ok = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

type Call = { url: string; init: RequestInit };

async function loadNative(answers: (url: string, init: RequestInit) => Response) {
  vi.stubEnv('VITE_NATIVE', '1');
  vi.stubEnv('VITE_API_BASE_URL', 'https://api.example.in/api');
  vi.resetModules();
  const calls: Call[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init: RequestInit = {}) => {
      calls.push({ url, init });
      return answers(url, init);
    }),
  );
  const session = await import('./nativeSession');
  const { api } = await import('./api');
  const saved: (string | null)[] = [];
  session.initSessionToken(null, async (v) => void saved.push(v));
  return { api, session, calls, saved };
}

const headersOf = (c: Call) => c.init.headers as Record<string, string>;

beforeEach(() => {
  document.cookie = 'csrf=web-token';
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.resetModules();
  document.cookie = 'csrf=; expires=Thu, 01 Jan 1970 00:00:00 GMT';
});

describe('native api() (NAT-06)', () => {
  it('signs in with the native header, keeps the token, and sends it as a bearer with no cookies or CSRF', async () => {
    const { api, session, calls, saved } = await loadNative((url) =>
      url.endsWith('/auth/login')
        ? ok({ user: { id: 'u1' }, mustChangePassword: false, token: 'jwt-1' })
        : ok({ ok: true }),
    );
    await api('/auth/login', { method: 'POST', body: { email: 'a@b.c', password: 'x' } });
    expect(calls[0]!.url).toBe('https://api.example.in/api/auth/login');
    expect(headersOf(calls[0]!)['X-Boss-Client']).toBe('native');
    expect(headersOf(calls[0]!)['X-CSRF-Token']).toBeUndefined();
    expect(calls[0]!.init.credentials).toBe('omit');
    expect(session.sessionToken()).toBe('jwt-1');
    expect(saved).toEqual(['jwt-1']);

    await api('/things', { method: 'POST', body: {} });
    const write = calls[1]!;
    expect(headersOf(write).Authorization).toBe('Bearer jwt-1');
    expect(headersOf(write)['X-CSRF-Token']).toBeUndefined();
    expect(calls.some((c) => c.url.endsWith('/auth/csrf'))).toBe(false);
  });

  it('takes a session only from sign-in and password change', async () => {
    const { api, session } = await loadNative(() => ok({ token: 'not-a-session' }));
    await api('/push/devices', { method: 'PUT', body: {} });
    await api('/auth/media-token');
    expect(session.sessionToken()).toBeNull();
  });

  it('forgets the token when the API rejects it', async () => {
    const { api, session, saved } = await loadNative(() =>
      ok({ error: { message: 'Not authenticated' } }, 401),
    );
    session.initSessionToken('stale', async (v) => void saved.push(v));
    await expect(api('/auth/me')).rejects.toMatchObject({ status: 401 });
    expect(session.sessionToken()).toBeNull();
    expect(saved).toEqual([null]);
  });

  it('points stored-image URLs at the API with one cached media token', async () => {
    const until = new Date(Date.now() + 24 * 3600 * 1000).toISOString();
    const { api, session, calls } = await loadNative((url) => {
      if (url.endsWith('/auth/media-token')) return ok({ token: 'mt.1', expiresAt: until });
      return ok({
        user: { avatarUrl: '/media/u/avatar/a.webp' },
        posts: [{ media: { thumb: { url: '/media/u/post/p.webp' } } }],
        note: 'not an image',
      });
    });
    session.initSessionToken('jwt-1', async () => {});
    const first = await api<{
      user: { avatarUrl: string };
      posts: { media: { thumb: { url: string } } }[];
      note: string;
    }>('/feed');
    expect(first.user.avatarUrl).toBe('https://api.example.in/media/u/avatar/a.webp?mt=mt.1');
    expect(first.posts[0]!.media.thumb.url).toBe(
      'https://api.example.in/media/u/post/p.webp?mt=mt.1',
    );
    expect(first.note).toBe('not an image');
    await api('/feed');
    expect(calls.filter((c) => c.url.endsWith('/auth/media-token'))).toHaveLength(1);
    const mediaCall = calls.find((c) => c.url.endsWith('/auth/media-token'))!;
    expect(headersOf(mediaCall).Authorization).toBe('Bearer jwt-1');
  });

  it('leaves image URLs alone when signed out', async () => {
    const { api, calls } = await loadNative(() => ok({ url: '/media/u/a.webp' }));
    expect((await api<{ url: string }>('/x')).url).toBe('/media/u/a.webp');
    expect(calls).toHaveLength(1);
  });
});

describe('web api() is unchanged', () => {
  it('keeps cookies and CSRF and never rewrites image URLs', async () => {
    vi.resetModules();
    const fetchMock = vi.fn(async () => ok({ url: '/media/u/a.webp', token: 'x' }));
    vi.stubGlobal('fetch', fetchMock);
    const { api } = await import('./api');
    const session = await import('./nativeSession');
    const res = await api<{ url: string }>('/auth/login', { method: 'POST', body: {} });
    expect(res.url).toBe('/media/u/a.webp');
    expect(session.sessionToken()).toBeNull();
    const [, init] = fetchMock.mock.calls.at(-1) as unknown as [string, RequestInit];
    expect(init.credentials).toBe('include');
    expect((init.headers as Record<string, string>)['X-CSRF-Token']).toBe('web-token');
    expect((init.headers as Record<string, string>)['X-Boss-Client']).toBeUndefined();
  });
});
