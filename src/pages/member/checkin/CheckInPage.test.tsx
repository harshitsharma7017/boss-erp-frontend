import { screen, within } from '@testing-library/react';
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
  'GET /api/check-ins/me?days=35': () => ({
    body: { today: '2026-12-14', dates: ['2026-12-13', '2026-12-14'], streak },
  }),
  'POST /api/check-ins': () => ({ status, body }),
});

async function scan(payload: string) {
  stubCamera(() => Promise.resolve({ getTracks: () => [{ stop: vi.fn() }] }));
  await userEvent.click(await screen.findByRole('button', { name: 'Scan the code' }));
  await vi.waitFor(() => expect(decode.cb).not.toBeNull());
  decode.cb!({ data: payload });
}

describe('member Check in (C-01)', () => {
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

  it('the 5-week history says each day in words, not colour alone', async () => {
    mockFetch(handlers(201, {}));
    renderApp('/member/check-in');
    const history = await screen.findByRole('region', { name: 'Last 5 weeks' });
    const days = within(history).getAllByRole('listitem');
    expect(days).toHaveLength(35);
    expect(days[34]).toHaveTextContent('Mon 14 Dec, checked in');
    expect(days[32]).toHaveTextContent('Sat 12 Dec, no check-in');
  });
});
