import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { todayIst } from '../../lib/dates';
import { asRole, mockFetch, renderApp } from '../../test/render';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

const TODAY = todayIst();
const checkIns = {
  date: TODAY,
  total: 1,
  items: [
    {
      id: 'c1',
      member: { id: 'm1', firstName: 'Aarav', role: 'member' },
      date: TODAY,
      at: '2026-12-10T01:12:00.000Z',
      voided: false,
      voidedAt: null,
      voidedBy: null,
    },
    {
      id: 'c2',
      member: { id: 'm2', firstName: 'Ishaan', role: 'member' },
      date: TODAY,
      at: '2026-12-10T01:30:00.000Z',
      voided: true,
      voidedAt: '2026-12-10T02:00:00.000Z',
      voidedBy: { id: 'a1', firstName: 'Admin', role: 'admin' },
    },
  ],
};
const base = (role: 'owner' | 'admin') => ({
  ...asRole(role),
  'GET /api/auth/csrf': () => ({ body: { csrfToken: 'x' } }),
  'GET /api/admin/reports/open-count': () => ({ body: { count: 0 } }),
  [`GET /api/attendance?date=${TODAY}`]: () => ({ body: { date: TODAY, rows: [] } }),
  [`GET /api/check-ins?date=${TODAY}`]: () => ({ body: checkIns }),
  'POST /api/check-ins/c1/void': () => ({
    body: { checkIn: { ...checkIns.items[0], voided: true } },
  }),
});

describe('Attendance: member check-ins', () => {
  it.each(['owner', 'admin'] as const)(
    '%s sees the Members tab with voided rows marked',
    async (role) => {
      mockFetch(base(role));
      renderApp('/admin/attendance?tab=members');
      expect(await screen.findByText('Aarav')).toBeInTheDocument();
      expect(screen.getByRole('tab', { name: 'Members' })).toHaveAttribute('aria-selected', 'true');
      expect(screen.getByText('1 check-in')).toBeInTheDocument();
      expect(screen.getByText('Voided')).toBeInTheDocument();
      expect(screen.getByText('Voided by Admin')).toBeInTheDocument();
      expect(screen.getByRole('link', { name: 'Open check-in screen' })).toHaveAttribute(
        'href',
        '/admin/check-in-display',
      );
      // The trainer gym QR belongs to the Trainers tab.
      expect(screen.queryByRole('button', { name: /gym QR/i })).not.toBeInTheDocument();
    },
  );

  it('switching tabs updates the URL', async () => {
    mockFetch(base('owner'));
    const router = renderApp('/admin/attendance');
    await userEvent.click(await screen.findByRole('tab', { name: 'Members' }));
    expect(router.state.location.search).toBe('?tab=members');
    expect(await screen.findByText('Aarav')).toBeInTheDocument();
  });

  it('void needs a reason and posts it', async () => {
    const f = mockFetch(base('admin'));
    renderApp('/admin/attendance?tab=members');
    await userEvent.click(await screen.findByRole('button', { name: "Void Aarav's check-in" }));
    const dialog = await screen.findByRole('dialog');
    const confirm = within(dialog).getByRole('button', { name: 'Void check-in' });
    expect(confirm).toBeDisabled();
    await userEvent.type(within(dialog).getByRole('textbox', { name: 'Reason' }), 'Scanned twice');
    await userEvent.click(confirm);
    await waitFor(() =>
      expect(
        f.mock.calls
          .filter(([u]) => String(u) === '/api/check-ins/c1/void')
          .map(([, i]) => JSON.parse(String(i?.body))),
      ).toEqual([{ reason: 'Scanned twice' }]),
    );
  });
});

describe('Check-in kiosk', () => {
  const qr = (expiresAt: string) => ({
    body: { payload: 'BOSS2.x', svg: '<svg/>', expiresAt, refreshAfterSeconds: 20 },
  });

  it('shows the rotating code full screen without the app shell', async () => {
    mockFetch({
      ...base('owner'),
      'GET /api/check-ins/display-qr': () => qr(new Date(Date.now() + 60_000).toISOString()),
    });
    renderApp('/admin/check-in-display');
    expect(await screen.findByRole('img', { name: 'Member check-in code' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Scan to check in' })).toBeInTheDocument();
    expect(screen.getByText('Open the BOSS app, then Home, then Check in')).toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: 'Primary' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Exit' })).toHaveAttribute(
      'href',
      '/admin/attendance?tab=members',
    );
  });

  it('says Reconnecting when the code has expired', async () => {
    mockFetch({
      ...base('owner'),
      'GET /api/check-ins/display-qr': () => qr(new Date(Date.now() - 1000).toISOString()),
    });
    renderApp('/admin/check-in-display');
    await screen.findByRole('img', { name: 'Member check-in code' });
    await act(async () => {});
    expect(screen.getByText('Reconnecting…')).toBeInTheDocument();
  });
});
