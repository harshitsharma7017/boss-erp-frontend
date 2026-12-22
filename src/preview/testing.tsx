import type { ReactElement } from 'react';
import { render } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router';
import { expect, vi } from 'vitest';
import type { Role } from '@contract';
import '../i18n';
import { AuthProvider } from '../lib/auth';
import { loadPreviewStrings } from './i18n/load';

/** A fake API for a page test: given the method, the path after /api (with its query) and the JSON body. */
export type FakeApi = (
  method: string,
  path: string,
  body: unknown,
) => { status?: number; body?: unknown } | undefined;

/**
 * Renders one page as a signed-in user (the session is put in the query cache, so /auth/me is never
 * asked) with the page strings loaded. With `api`, requests go to that fake (unknown paths are 404);
 * without it every request is 404 and `fetchMock` is the spy for "this page never calls /api".
 */
export async function renderPreview(
  ui: ReactElement,
  {
    role = 'owner',
    path = '/',
    firstName = 'Test',
    userId = 'me',
    api,
  }: { role?: Role; path?: string; firstName?: string; userId?: string; api?: FakeApi } = {},
) {
  await loadPreviewStrings();
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const method = (init?.method ?? 'GET').toUpperCase();
    const url = String(input).replace(/^\/api/, '');
    if (url === '/auth/csrf') return json(200, { csrfToken: 'test' });
    const body = typeof init?.body === 'string' ? (JSON.parse(init.body) as unknown) : undefined;
    const res = api?.(method, url, body);
    if (!res) return json(404, { error: { message: 'Not found', code: 'not_found' } });
    return res.status === 204
      ? new Response(null, { status: 204 })
      : json(res.status ?? 200, res.body);
  });
  vi.stubGlobal('fetch', fetchMock);
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  queryClient.setQueryData(['me'], {
    user: { id: userId, firstName, email: 'test@boss.local', phone: null, avatarUrl: null, role },
    mustChangePassword: false,
  });
  const utils = render(
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <MemoryRouter initialEntries={[path]}>{ui}</MemoryRouter>
      </AuthProvider>
    </QueryClientProvider>,
  );
  return { ...utils, fetchMock };
}

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body ?? null), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });

/** The (method, path) pairs a page asked for, in order: "GET /admin/tasks". */
export const calls = (fetchMock: { mock: { calls: unknown[][] } }) =>
  fetchMock.mock.calls
    .map(([input, init]) => {
      const method = ((init as RequestInit | undefined)?.method ?? 'GET').toUpperCase();
      return `${method} ${String(input).replace(/^\/api/, '')}`;
    })
    .filter((c) => c !== 'GET /auth/csrf');

/** Preview pages never reach out: no /api call, and no link that opens WhatsApp, SMS, a phone or a mail app. */
export function expectNoOutreach(fetchMock: { mock: { calls: unknown[] } }) {
  expect(fetchMock.mock.calls).toHaveLength(0);
  expectNoOutsideLinks();
}

/** No link that opens WhatsApp, SMS, a phone or a mail app. */
export function expectNoOutsideLinks() {
  const bad = [...document.querySelectorAll('a[href]')].filter((a) =>
    /^(https?:\/\/wa\.me|sms:|tel:|mailto:)/i.test(a.getAttribute('href') ?? ''),
  );
  expect(bad).toHaveLength(0);
}
