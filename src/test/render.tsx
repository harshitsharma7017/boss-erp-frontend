import { render } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, RouterProvider, createMemoryRouter } from 'react-router';
import { vi } from 'vitest';
import '../i18n';
import { AuthProvider } from '../lib/auth';
import { routes } from '../routes';

type Handler = (url: string, init?: RequestInit) => { status?: number; body: unknown };

/** Stubs fetch with a tiny route table keyed by "METHOD path". */
export function mockFetch(handlers: Record<string, Handler>) {
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const key = `${(init?.method ?? 'GET').toUpperCase()} ${url}`;
    const handler = handlers[key];
    const { status = 200, body } = handler ? handler(url, init) : { status: 404, body: {} };
    return new Response(JSON.stringify(body), {
      status,
      headers: { 'Content-Type': 'application/json' },
    });
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

export function renderApp(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <RouterProvider router={router} />
      </AuthProvider>
    </QueryClientProvider>,
  );
  return router;
}

export const asRole = (
  role: 'owner' | 'admin' | 'trainer' | 'member',
  mustChangePassword = false,
) => ({
  'GET /api/auth/me': () => ({
    body: {
      user: {
        id: '1',
        firstName: 'Test',
        email: 'test@boss.local',
        phone: '+919000000004',
        avatarUrl: null,
        role,
        gym: role === 'owner' ? null : { id: 'g1', name: 'Saibaba Colony', code: 'SBC' },
      },
      mustChangePassword,
    },
  }),
});
export const signedOut = {
  'GET /api/auth/me': () => ({ status: 401, body: { error: { message: 'Not authenticated' } } }),
};

/** Renders one component with a query client, a memory router and i18n, without the whole app. */
export function renderWithProviders(ui: React.ReactElement, path = '/') {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const utils = render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[path]}>{ui}</MemoryRouter>
    </QueryClientProvider>,
  );
  return { ...utils, queryClient };
}
