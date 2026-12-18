import type { ReactElement } from 'react';
import { render } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router';
import { expect, vi } from 'vitest';
import type { Role } from '@contract';
import '../i18n';
import { AuthProvider } from '../lib/auth';
import { loadPreviewStrings } from './i18n/load';

/**
 * Renders one preview page as a signed-in user (the session is put in the query cache, so there is no
 * request at all) with the preview strings loaded. `fetchMock` is the spy for "this page never calls /api".
 */
export async function renderPreview(
  ui: ReactElement,
  {
    role = 'owner',
    path = '/',
    firstName = 'Test',
  }: { role?: Role; path?: string; firstName?: string } = {},
) {
  await loadPreviewStrings();
  const fetchMock = vi.fn(async () => new Response('{}', { status: 404 }));
  vi.stubGlobal('fetch', fetchMock);
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  queryClient.setQueryData(['me'], {
    user: { id: 'me', firstName, email: 'test@boss.local', phone: null, avatarUrl: null, role },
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

/** Preview pages never reach out: no /api call, and no link that opens WhatsApp, SMS, a phone or a mail app. */
export function expectNoOutreach(fetchMock: { mock: { calls: unknown[] } }) {
  expect(fetchMock.mock.calls).toHaveLength(0);
  const bad = [...document.querySelectorAll('a[href]')].filter((a) =>
    /^(https?:\/\/wa\.me|sms:|tel:|mailto:)/i.test(a.getAttribute('href') ?? ''),
  );
  expect(bad).toHaveLength(0);
}
