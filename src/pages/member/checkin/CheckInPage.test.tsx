import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { asRole, mockFetch, renderApp } from '../../../test/render';

const decode = vi.hoisted(() => ({ cb: null as null | ((r: { data: string }) => void) }));
vi.mock('qr-scanner', () => ({
  default: class {
    constructor(_video: unknown, cb: (r: { data: string }) => void) {
      decode.cb = cb;
    }
    start = async () => {};
    stop() {}
    destroy() {}
  },
}));

function stubCamera(getUserMedia: () => Promise<unknown>) {
  Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia } });
  Object.defineProperty(window, 'isSecureContext', { configurable: true, value: true });
}
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  Reflect.deleteProperty(navigator, 'mediaDevices');
});

const streak = {
  state: 'active',
  current: 4,
  best: 9,
  checkedInToday: true,
  lastCheckInDate: '2026-12-14',
  restDaysLeft: 2,
};
const handlers = (status: number, body: object) => ({
  ...asRole('member'),
  'GET /api/auth/csrf': () => ({ body: { csrfToken: 'x' } }),
  'POST /api/check-ins': () => ({ status, body }),
});

async function scan(payload: string) {
  stubCamera(() => Promise.resolve({ getTracks: () => [{ stop: vi.fn() }] }));
  await userEvent.click(await screen.findByRole('button', { name: 'Scan the code' }));
  await vi.waitFor(() => expect(decode.cb).not.toBeNull());
  decode.cb!({ data: payload });
}

describe('member Check in (C-01)', () => {
  it('explains what to scan before the camera opens, and hides that card while scanning', async () => {
    mockFetch(handlers(201, {}));
    renderApp('/member/check-in');
    const hero = await screen.findByRole('region', { name: 'Check in at the desk' });
    expect(hero).toHaveTextContent('Scan the code on the front-desk screen.');
    stubCamera(() => Promise.resolve({ getTracks: () => [{ stop: vi.fn() }] }));
    await userEvent.click(screen.getByRole('button', { name: 'Scan the code' }));
    await vi.waitFor(() =>
      expect(screen.queryByRole('region', { name: 'Check in at the desk' })).toBeNull(),
    );
  });

  it('scans the desk code and shows the time and streak', async () => {
    const fetchMock = mockFetch(
      handlers(201, {
        checkIn: { date: '2026-12-14', at: '2026-12-14T01:12:00.000Z' },
        alreadyCheckedIn: false,
        streak,
      }),
    );
    renderApp('/member/check-in');
    await scan('BOSS2.x.1.sig');
    expect(await screen.findByText('Checked in at 6:42 AM')).toBeInTheDocument();
    expect(screen.getByText('Streak: 4 days')).toBeInTheDocument();
    const call = fetchMock.mock.calls.find(
      ([u, i]) => String(u).endsWith('/check-ins') && i?.method === 'POST',
    );
    expect(JSON.parse(String(call![1]!.body))).toEqual({ qr: 'BOSS2.x.1.sig' });
  });

  it('says when the member already checked in today', async () => {
    mockFetch(
      handlers(200, {
        checkIn: { date: '2026-12-14', at: '2026-12-14T01:12:00.000Z' },
        alreadyCheckedIn: true,
        streak,
      }),
    );
    renderApp('/member/check-in');
    await scan('BOSS2.x.1.sig');
    expect(await screen.findByText('You already checked in today at 6:42 AM')).toBeInTheDocument();
  });

  it.each([
    ['qr_expired', 'That code has expired. Scan the screen again.'],
    ['use_desk_qr', 'That is the staff code. Scan the code on the front-desk screen.'],
    ['invalid_qr', 'That is not the check-in code. Scan the front-desk screen.'],
    ['rate_limited', 'Too many scans. Try again in a minute.'],
    ['boom', 'Could not check in. Try again.'],
  ])('C-02: %s has its own message', async (code, text) => {
    mockFetch(handlers(code === 'rate_limited' ? 429 : 400, { error: { code, message: 'x' } }));
    renderApp('/member/check-in');
    await scan('nope');
    expect(await screen.findByText(text)).toBeInTheDocument();
  });

  it('C-08 / P-05: a denied camera names the problem', async () => {
    mockFetch(handlers(201, {}));
    stubCamera(() => Promise.reject(Object.assign(new Error('x'), { name: 'NotAllowedError' })));
    renderApp('/member/check-in');
    await userEvent.click(await screen.findByRole('button', { name: 'Scan the code' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Camera is blocked');
  });

  it('has no history: the check-in history lives on the Profile', async () => {
    const fetchMock = mockFetch(handlers(201, {}));
    renderApp('/member/check-in');
    await screen.findByRole('button', { name: 'Scan the code' });
    expect(screen.queryByText('Last 5 weeks')).not.toBeInTheDocument();
    expect(screen.queryAllByRole('listitem')).toHaveLength(0);
    expect(fetchMock.mock.calls.some(([u]) => String(u).includes('/check-ins/me'))).toBe(false);
  });
});
