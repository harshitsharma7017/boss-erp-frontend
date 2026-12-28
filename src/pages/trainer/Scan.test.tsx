import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { asRole, mockFetch, renderApp } from '../../test/render';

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

const stream = { getTracks: () => [{ stop: vi.fn() }] };

function stubCamera(getUserMedia: () => Promise<unknown>) {
  Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia } });
  Object.defineProperty(window, 'isSecureContext', { configurable: true, value: true });
}

beforeEach(() => {
  decode.cb = null;
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  Reflect.deleteProperty(navigator, 'mediaDevices');
  Object.defineProperty(window, 'isSecureContext', { configurable: true, value: true });
  Object.defineProperty(navigator, 'onLine', { configurable: true, value: true });
});

const scanResult = (over: object = {}) => ({
  attendance: {
    segment: 0,
    start: '06:00',
    end: '12:00',
    status: 'on_time',
    scannedAt: '2026-12-10T00:30:00.000Z',
    lateMinutes: 0,
  },
  shiftCode: 'MORNING',
  alreadyRecorded: false,
  ...over,
});

const handlers = (body: object, status = 200) => ({
  ...asRole('trainer'),
  'GET /api/auth/csrf': () => ({ body: { csrfToken: 'x' } }),
  'POST /api/attendance/scan': () => ({ status, body }),
});

async function startScan() {
  await userEvent.click(await screen.findByRole('button', { name: 'Start scan' }));
}

describe('T4 scan', () => {
  it('P-05: a denied camera shows the Android steps', async () => {
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(
      'Mozilla/5.0 (Linux; Android 14) Chrome/120',
    );
    stubCamera(() =>
      Promise.reject(Object.assign(new Error('denied'), { name: 'NotAllowedError' })),
    );
    mockFetch(asRole('trainer'));
    renderApp('/trainer/scan');
    await startScan();
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Camera is blocked');
    expect(alert).toHaveTextContent('lock icon');
    expect(alert).toHaveTextContent('Permissions');
  });

  it('P-05: a denied camera shows the iPhone steps', async () => {
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue(
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0)',
    );
    stubCamera(() =>
      Promise.reject(Object.assign(new Error('denied'), { name: 'NotAllowedError' })),
    );
    mockFetch(asRole('trainer'));
    renderApp('/trainer/scan');
    await startScan();
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Settings, then Safari, then Camera',
    );
  });

  it('says so when there is no camera or the page is not secure', async () => {
    stubCamera(() => Promise.reject(Object.assign(new Error('none'), { name: 'NotFoundError' })));
    mockFetch(asRole('trainer'));
    renderApp('/trainer/scan');
    await startScan();
    expect(await screen.findByRole('alert')).toHaveTextContent('No camera was found');

    Object.defineProperty(window, 'isSecureContext', { configurable: true, value: false });
    await userEvent.click(screen.getByRole('button', { name: 'Start scan' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('secure (HTTPS)');
  });

  it('disables scanning offline with a clear message', async () => {
    Object.defineProperty(navigator, 'onLine', { configurable: true, value: false });
    mockFetch(asRole('trainer'));
    renderApp('/trainer/scan');
    expect(await screen.findByText('Scans need a connection')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Start scan' })).toBeDisabled();
  });

  it('says what to do before the camera opens, and hides the hint while scanning', async () => {
    Object.defineProperty(navigator, 'onLine', { configurable: true, value: true });
    stubCamera(async () => stream);
    mockFetch(handlers(scanResult()));
    renderApp('/trainer/scan');
    expect(
      await screen.findByRole('heading', { name: 'Check in for your shift' }),
    ).toBeInTheDocument();
    await startScan();
    await waitFor(() =>
      expect(screen.queryByRole('heading', { name: 'Check in for your shift' })).toBeNull(),
    );
  });

  it('R-12: a scan on time shows the result and the shift line', async () => {
    stubCamera(async () => stream);
    mockFetch(handlers(scanResult()));
    renderApp('/trainer/scan');
    await startScan();
    await waitFor(() => expect(decode.cb).toBeTruthy());
    decode.cb!({ data: 'BOSS1.main.sig' });
    expect(await screen.findByText('Checked in, on time')).toBeInTheDocument();
    expect(screen.getByText('Morning 06:00–12:00')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Scan again' })).toBeInTheDocument();
  });

  it('R-11: a late scan shows the minutes', async () => {
    stubCamera(async () => stream);
    const late = scanResult();
    Object.assign(late.attendance, { status: 'late', lateMinutes: 8 });
    mockFetch(handlers(late));
    renderApp('/trainer/scan');
    await startScan();
    await waitFor(() => expect(decode.cb).toBeTruthy());
    decode.cb!({ data: 'BOSS1.main.sig' });
    expect(await screen.findByText('Checked in, 8 minutes late')).toBeInTheDocument();
  });

  it('shows the API error for an invalid QR and the scan window', async () => {
    stubCamera(async () => stream);
    mockFetch(handlers({ error: { code: 'outside_scan_window', message: 'x' } }, 409));
    renderApp('/trainer/scan');
    await startScan();
    await waitFor(() => expect(decode.cb).toBeTruthy());
    decode.cb!({ data: 'whatever' });
    expect(await screen.findByText(/60 minutes before your shift/)).toBeInTheDocument();
  });

  it('does not expose the e2e hook in normal runs', async () => {
    mockFetch(asRole('trainer'));
    renderApp('/trainer/scan');
    await screen.findByRole('button', { name: 'Start scan' });
    expect(window.__bossE2E).toBeUndefined();
  });
});
