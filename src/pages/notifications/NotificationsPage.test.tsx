import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { asRole, mockFetch, renderApp } from '../../test/render';

afterEach(() => vi.unstubAllGlobals());

const item = (id: string, type: string, payload: object, readAt: string | null = null) => ({
  id,
  type,
  payload,
  readAt,
  createdAt: '2026-12-10T05:00:00.000Z',
});

const list = (items: object[], unreadCount: number, nextCursor: string | null = null) => ({
  'GET /api/notifications?limit=20': () => ({ body: { items, nextCursor, unreadCount } }),
});

const shift = item('1', 'shift_changed', {
  cause: 'roster_edit',
  date: '2026-12-14',
  shiftCode: 'MORNING',
  segments: [{ start: '06:00', end: '12:00' }],
});
const approved = item('2', 'request_approved', {
  requestId: 'r',
  requestType: 'swap',
  date: '2026-12-15',
  note: 'Enjoy',
});
const declined = item(
  '3',
  'request_declined',
  { requestId: 'q', requestType: 'day_off', date: '2026-12-16', note: null },
  '2026-12-10T06:00:00.000Z',
);

describe('T5 notifications', () => {
  it('renders each type from i18n and marks the unread ones', async () => {
    mockFetch({ ...asRole('trainer'), ...list([shift, approved, declined], 2) });
    renderApp('/trainer/notifications');
    expect(await screen.findByText(/changed to Morning 06:00–12:00/)).toBeInTheDocument();
    expect(
      screen.getByText(/swap shift request for .* was approved\. Note: Enjoy/),
    ).toBeInTheDocument();
    expect(screen.getByText(/day off request for .* was declined\./)).toBeInTheDocument();
    expect(screen.getAllByText('Unread')).toHaveLength(2);
  });

  it('marks an item read when opened', async () => {
    const fetchMock = mockFetch({
      ...asRole('trainer'),
      ...list([shift], 1),
      'POST /api/notifications/1/read': () => ({ body: { unreadCount: 0 } }),
      'GET /api/auth/csrf': () => ({ body: { csrfToken: 'x' } }),
    });
    renderApp('/trainer/notifications');
    await userEvent.click(await screen.findByRole('button', { name: /changed to Morning/ }));
    await waitFor(() =>
      expect(
        fetchMock.mock.calls.some(
          ([u, i]) => String(u).endsWith('/notifications/1/read') && i?.method === 'POST',
        ),
      ).toBe(true),
    );
  });

  it('marks all read and works for members too', async () => {
    const fetchMock = mockFetch({
      ...asRole('member'),
      ...list([shift, approved], 2),
      'POST /api/notifications/read-all': () => ({ body: { unreadCount: 0 } }),
      'GET /api/auth/csrf': () => ({ body: { csrfToken: 'x' } }),
    });
    renderApp('/member/notifications');
    await userEvent.click(await screen.findByRole('button', { name: 'Mark all read' }));
    await waitFor(() =>
      expect(
        fetchMock.mock.calls.some(([u]) => String(u).endsWith('/notifications/read-all')),
      ).toBe(true),
    );
  });

  it('shows the empty state', async () => {
    mockFetch({ ...asRole('trainer'), ...list([], 0) });
    renderApp('/trainer/notifications');
    expect(await screen.findByText('No notifications yet.')).toBeInTheDocument();
  });
});

describe('notification center groups', () => {
  it('groups by category with unread counts and only shows groups that have items', async () => {
    mockFetch({ ...asRole('trainer'), ...list([shift, approved, declined], 2) });
    renderApp('/trainer/notifications');
    const shifts = await screen.findByRole('region', { name: 'Shift changes' });
    expect(shifts).toHaveTextContent('1 unread');
    const requests = screen.getByRole('region', { name: 'Requests' });
    expect(requests).toHaveTextContent('1 unread');
    expect(screen.queryByRole('region', { name: 'Partner matching' })).not.toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Community' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Mark all read' })).toBeInTheDocument();
  });
});
