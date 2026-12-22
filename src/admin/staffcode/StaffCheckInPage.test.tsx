import { act, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PassScanResult } from '@contract';
import { addDays, formatDate, todayIst } from '../../lib/dates';
import { calls, renderPreview, type FakeApi } from '../../preview/testing';
import { asRole, mockFetch, renderApp } from '../../test/render';
import StaffCheckInPage from './StaffCheckInPage';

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
const stream = { getTracks: () => [{ stop: vi.fn() }] };

beforeEach(() => {
  decode.cb = null;
  stubCamera(() => Promise.resolve(stream));
});
afterEach(() => {
  vi.unstubAllGlobals();
  Reflect.deleteProperty(navigator, 'mediaDevices');
});

const QR = {
  payload: 'staff.v1.abc',
  svg: '<svg xmlns="http://www.w3.org/2000/svg"/>',
  expiresAt: new Date(Date.now() + 30_000).toISOString(),
  refreshAfterSeconds: 20,
};
const ALLOW: PassScanResult = {
  entry: 'allow',
  reason: null,
  member: { id: 'm-aarav', firstName: 'Aarav' },
  membership: {
    planName: 'Gym',
    modeName: '3 months',
    endDate: addDays(todayIst(), 25),
    state: 'active',
  },
  checkIn: { date: todayIst(), at: `${todayIst()}T07:15:00+05:30` },
  alreadyCheckedIn: false,
};

function kioskApi(answer: (qr: string) => ReturnType<FakeApi>) {
  const scans: unknown[] = [];
  const api: FakeApi = (method, path, body) => {
    if (method === 'GET' && path === '/attendance/display-qr') return { body: QR };
    if (method === 'POST' && path === '/check-ins/pass-scan') {
      scans.push(body);
      return answer((body as { qr: string }).qr);
    }
    return undefined;
  };
  return { api, scans };
}

async function scanPass(user: ReturnType<typeof userEvent.setup>, qr: string) {
  await user.click(screen.getByRole('button', { name: /Scan (member|next) pass/ }));
  await vi.waitFor(() => expect(decode.cb).not.toBeNull());
  await act(async () => decode.cb!({ data: qr }));
}

describe('Staff check-in kiosk', () => {
  it('shows the rotating trainer code from the API, full screen', async () => {
    const { api } = kioskApi(() => ({ body: ALLOW }));
    const { fetchMock } = await renderPreview(<StaffCheckInPage />, { role: 'owner', api });
    expect(screen.getByRole('heading', { level: 1, name: 'Staff check-in' })).toBeInTheDocument();
    expect(await screen.findByRole('img', { name: 'Trainer check-in code' })).toHaveAttribute(
      'src',
      expect.stringContaining('data:image/svg+xml'),
    );
    expect(
      screen.getByText('Trainers scan this code with the BOSS app to check in.'),
    ).toBeInTheDocument();
    expect(screen.queryByText('Sample data')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Exit to Attendance' })).toHaveAttribute(
      'href',
      '/admin/attendance',
    );
    expect(calls(fetchMock)).toEqual(['GET /attendance/display-qr']);
  });

  it('scans a member pass and lets them in, first name only', async () => {
    const user = userEvent.setup();
    const { api, scans } = kioskApi(() => ({ status: 201, body: ALLOW }));
    await renderPreview(<StaffCheckInPage />, { role: 'admin', api });
    await scanPass(user, 'pass.v1.aarav');
    const panel = within(screen.getByRole('region', { name: 'Member pass' }));
    expect(await panel.findByText('Aarav can come in')).toBeInTheDocument();
    expect(panel.getByText('Gym, 3 months')).toBeInTheDocument();
    expect(
      panel.getByText(`Active until ${formatDate(addDays(todayIst(), 25), 'en')}`),
    ).toBeInTheDocument();
    expect(panel.getByText('Checked in at 07:15')).toBeInTheDocument();
    expect(scans).toEqual([{ qr: 'pass.v1.aarav' }]);
    expect(panel.getByRole('button', { name: 'Scan next pass' })).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/\d{5} ?\d{5}|@/);
  });

  it('says when the member is already in, or cannot come in and why', async () => {
    const user = userEvent.setup();
    const { api } = kioskApi((qr) =>
      qr === 'again'
        ? { body: { ...ALLOW, alreadyCheckedIn: true } }
        : {
            body: {
              ...ALLOW,
              entry: 'deny',
              reason: 'no_active_membership',
              membership: null,
              checkIn: null,
              member: { id: 'm-diya', firstName: 'Diya' },
            },
          },
    );
    await renderPreview(<StaffCheckInPage />, { role: 'admin', api });
    await scanPass(user, 'again');
    expect(await screen.findByText('Already checked in today')).toBeInTheDocument();
    await scanPass(user, 'lapsed');
    expect(await screen.findByText('Diya cannot come in')).toBeInTheDocument();
    expect(screen.getByText('No active membership')).toBeInTheDocument();
    expect(screen.queryByText(/Checked in/)).not.toBeInTheDocument();
  });

  it("shows the server's reason for a bad pass", async () => {
    const user = userEvent.setup();
    const { api } = kioskApi(() => ({
      status: 400,
      body: {
        error: {
          code: 'pass_expired',
          message: 'That pass has expired. Ask the member to refresh it.',
        },
      },
    }));
    await renderPreview(<StaffCheckInPage />, { role: 'admin', api });
    await scanPass(user, 'old');
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'That pass has expired. Ask the member to refresh it.',
    );
  });

  it('names the camera problem when access is blocked', async () => {
    const user = userEvent.setup();
    stubCamera(() => Promise.reject(Object.assign(new Error('no'), { name: 'NotAllowedError' })));
    const { api, scans } = kioskApi(() => ({ body: ALLOW }));
    await renderPreview(<StaffCheckInPage />, { role: 'admin', api });
    await user.click(screen.getByRole('button', { name: 'Scan member pass' }));
    expect(await screen.findByRole('alert')).toBeInTheDocument();
    expect(scans).toEqual([]);
  });
});

describe('Staff check-in route', () => {
  it.each(['owner', 'admin'] as const)(
    'opens full screen for the %s, outside the app shell, with the preview flag off',
    async (role) => {
      vi.stubEnv('DEV', false);
      vi.stubEnv('VITE_PREVIEW_PAGES', '');
      mockFetch(asRole(role));
      renderApp('/admin/staff-check-in');
      expect(
        await screen.findByRole('heading', { level: 1, name: 'Staff check-in' }),
      ).toBeInTheDocument();
      expect(screen.queryByRole('navigation', { name: 'Primary' })).not.toBeInTheDocument();
      vi.unstubAllEnvs();
    },
  );

  it.each(['trainer', 'member'] as const)('sends a %s back to their own home', async (role) => {
    mockFetch(asRole(role));
    const router = renderApp('/admin/staff-check-in');
    await screen.findByRole('navigation', { name: 'Primary' });
    expect(router.state.location.pathname).toBe(
      role === 'trainer' ? '/trainer/overview' : '/member/home',
    );
  });
});
