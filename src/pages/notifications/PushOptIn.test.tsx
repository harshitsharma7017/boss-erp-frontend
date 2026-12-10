import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { asRole, mockFetch, renderApp } from '../../test/render';

const KEY =
  'BCQE5NNcg0lW-xJlWW8E3frhfAtyuI61nmtxhrDvSKDfOVroKImBQO90p6JdvheYcxPN4LacBZblz164tkGX0s0';
const vapid = (enabled = true) => ({
  'GET /api/push/vapid-public-key': () => ({
    body: { enabled, publicKey: enabled ? KEY : null },
  }),
  'GET /api/notifications?limit=20': () => ({
    body: { items: [], nextCursor: null, unreadCount: 0 },
  }),
});

const subscription = {
  endpoint: 'https://push.example/1',
  toJSON: () => ({ endpoint: 'https://push.example/1', keys: { p256dh: 'p', auth: 'a' } }),
};
const subscribe = vi.fn(async () => subscription);

function stubBrowser(permission: NotificationPermission, supported = true) {
  if (!supported) return;
  vi.stubGlobal('PushManager', class {});
  vi.stubGlobal('Notification', {
    permission,
    requestPermission: vi.fn(async () => 'granted' as const),
  });
  Object.defineProperty(navigator, 'serviceWorker', {
    configurable: true,
    value: {
      ready: Promise.resolve({ pushManager: { getSubscription: async () => null, subscribe } }),
    },
  });
}

beforeEach(() => subscribe.mockClear());
afterEach(() => {
  vi.unstubAllGlobals();
  Reflect.deleteProperty(navigator, 'serviceWorker');
  vi.restoreAllMocks();
});

describe('push opt-in', () => {
  it('is hidden when the browser has no PushManager', async () => {
    mockFetch({ ...asRole('trainer'), ...vapid() });
    renderApp('/trainer/notifications');
    await screen.findByText('No notifications yet.');
    expect(screen.queryByText('Turn on notifications')).not.toBeInTheDocument();
  });

  it('is hidden when the server has push disabled', async () => {
    stubBrowser('default');
    mockFetch({ ...asRole('trainer'), ...vapid(false) });
    renderApp('/trainer/notifications');
    await screen.findByText('No notifications yet.');
    expect(screen.queryByText('Turn on notifications')).not.toBeInTheDocument();
  });

  it('subscribes only after the user taps the button, and registers it with the API', async () => {
    stubBrowser('default');
    const fetchMock = mockFetch({
      ...asRole('trainer'),
      ...vapid(),
      'POST /api/push/subscribe': () => ({ body: { ok: true } }),
      'GET /api/auth/csrf': () => ({ body: { csrfToken: 'x' } }),
    });
    renderApp('/trainer/notifications');
    const button = await screen.findByRole('button', { name: 'Turn on notifications' });
    expect(subscribe).not.toHaveBeenCalled();
    await userEvent.click(button);
    await waitFor(() => expect(subscribe).toHaveBeenCalled());
    const call = fetchMock.mock.calls.find(([u]) => String(u).endsWith('/push/subscribe'))!;
    expect(JSON.parse(String(call[1]!.body))).toEqual({
      endpoint: 'https://push.example/1',
      keys: { p256dh: 'p', auth: 'a' },
    });
    await waitFor(() =>
      expect(
        screen.queryByRole('button', { name: 'Turn on notifications' }),
      ).not.toBeInTheDocument(),
    );
  });

  it('tells iPhone users to add the app to the Home Screen first', async () => {
    stubBrowser('default');
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0)',
    );
    mockFetch({ ...asRole('trainer'), ...vapid() });
    renderApp('/trainer/notifications');
    expect(await screen.findByText(/Add to Home Screen first/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Turn on notifications' })).not.toBeInTheDocument();
  });

  it('explains how to re-enable when permission was denied', async () => {
    stubBrowser('denied');
    mockFetch({ ...asRole('trainer'), ...vapid() });
    renderApp('/trainer/notifications');
    expect(await screen.findByText(/Notifications are blocked/)).toBeInTheDocument();
  });
});
