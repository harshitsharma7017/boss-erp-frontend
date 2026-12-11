import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { asRole, mockFetch, renderApp } from '../../../test/render';
import { PROFILE, booking, match, me } from '../../../test/buddyFixtures';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

type H = (url: string, init?: RequestInit) => { status?: number; body: unknown };
const base = (extra: Record<string, H> = {}) => ({
  ...asRole('member'),
  'GET /api/auth/csrf': () => ({ body: { csrfToken: 'x' } }),
  'GET /api/buddy/me': () => ({ body: me({ profile: PROFILE }) }),
  'GET /api/buddy/matches': () => ({ body: { matches: [match()] } }),
  'GET /api/buddy/matches/m1/booking-suggestion': () => ({
    body: { date: '2026-12-12', startTime: '18:30' },
  }),
  'GET /api/buddy/bookings?scope=upcoming': () => ({ body: { bookings: [booking()] } }),
  'GET /api/buddy/bookings?scope=past': () => ({ body: { bookings: [] } }),
  ...extra,
});
const calls = (f: ReturnType<typeof mockFetch>, method: string) =>
  f.mock.calls
    .filter(([, i]) => i?.method === method)
    .map(([u, i]) => [String(u), i?.body ? JSON.parse(String(i.body)) : undefined] as const);

describe('M6 book together (B-05)', () => {
  it('one tap books the suggestion with an empty body', async () => {
    const f = mockFetch(
      base({
        'POST /api/buddy/matches/m1/book': () => ({ status: 201, body: { booking: booking() } }),
      }),
    );
    const user = userEvent.setup();
    renderApp('/member/buddy/matches/m1');
    expect(await screen.findByText(/Suggested: /)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Book together' }));
    expect(await screen.findByText('Session booked.')).toBeInTheDocument();
    expect(calls(f, 'POST')).toContainEqual(['/api/buddy/matches/m1/book', {}]);
  });

  it('Pick another time shows date chips, the reminder note, and books the chosen time', async () => {
    const f = mockFetch(
      base({
        'POST /api/buddy/matches/m1/book': () => ({ status: 201, body: { booking: booking() } }),
      }),
    );
    const user = userEvent.setup();
    renderApp('/member/buddy/matches/m1');
    await user.click(await screen.findByRole('button', { name: 'Pick another time' }));
    const dialog = await screen.findByRole('dialog', { name: 'Book with Kabir' });
    expect(within(dialog).getAllByRole('radio')).toHaveLength(14);
    expect(
      within(dialog).getByText("We'll remind you both 2 hours and 15 minutes before."),
    ).toBeInTheDocument();
    await user.selectOptions(within(dialog).getByLabelText('Start time'), '19:00');
    await user.click(within(dialog).getByRole('button', { name: 'Book session' }));
    await waitFor(() =>
      expect(calls(f, 'POST').find(([u]) => u.endsWith('/book'))?.[1]).toMatchObject({
        startTime: '19:00',
      }),
    );
  });

  it('maps a conflict to a clear message and stays open', async () => {
    mockFetch(
      base({
        'POST /api/buddy/matches/m1/book': () => ({
          status: 409,
          body: { error: { code: 'booking_conflict', message: 'x' } },
        }),
      }),
    );
    const user = userEvent.setup();
    renderApp('/member/buddy/matches/m1');
    await user.click(await screen.findByRole('button', { name: 'Book together' }));
    expect(
      await screen.findByText('One of you already has a session that overlaps.'),
    ).toBeInTheDocument();
  });

  it('shows the next session on the match', async () => {
    mockFetch(
      base({
        'GET /api/buddy/matches': () => ({
          body: { matches: [match({ nextBooking: booking() })] },
        }),
      }),
    );
    renderApp('/member/buddy/matches/m1');
    expect(await screen.findByText(/Sat 12 Dec, 6:30\s?PM/i)).toBeInTheDocument();
  });
});

describe('bookings page (B-05)', () => {
  it('lists upcoming sessions with the partner, reminders and cancel after confirming', async () => {
    const f = mockFetch(base({ 'POST /api/buddy/bookings/b1/cancel': () => ({ body: null }) }));
    const user = userEvent.setup();
    renderApp('/member/book');
    expect(await screen.findByRole('heading', { name: 'Kabir' })).toBeInTheDocument();
    expect(screen.getByText('2 h before: Reminder due')).toBeInTheDocument();
    expect(screen.getByText('15 min before: Reminder due')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Cancel session' }));
    const dialog = await screen.findByRole('dialog', { name: 'Cancel this session?' });
    expect(
      within(dialog).getByText('Kabir will be told the session was cancelled.'),
    ).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Cancel session' }));
    await waitFor(() =>
      expect(calls(f, 'POST').map(([u]) => u)).toContain('/api/buddy/bookings/b1/cancel'),
    );
  });

  it('past tab and empty states', async () => {
    mockFetch(
      base({ 'GET /api/buddy/bookings?scope=upcoming': () => ({ body: { bookings: [] } }) }),
    );
    const user = userEvent.setup();
    renderApp('/member/book');
    expect(await screen.findByText('No sessions booked yet.')).toBeInTheDocument();
    await user.click(screen.getByRole('tab', { name: 'Past' }));
    expect(await screen.findByText('No past sessions.')).toBeInTheDocument();
  });

  it('shows an error with Retry', async () => {
    mockFetch(
      base({ 'GET /api/buddy/bookings?scope=upcoming': () => ({ status: 500, body: {} }) }),
    );
    renderApp('/member/book');
    expect(await screen.findByText('Could not load your sessions.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument();
  });
});

describe('booking notifications', () => {
  it('renders created, cancelled and reminder items and links to the sessions', async () => {
    const payload = {
      bookingId: 'b1',
      memberId: 'k1',
      firstName: 'Kabir',
      date: '2026-12-12',
      startTime: '18:30',
    };
    mockFetch(
      base({
        'GET /api/notifications?limit=20': () => ({
          body: {
            unreadCount: 3,
            nextCursor: null,
            items: [
              {
                id: 'n1',
                type: 'booking_created',
                readAt: null,
                createdAt: '2026-12-11T06:00:00.000Z',
                payload,
              },
              {
                id: 'n2',
                type: 'booking_cancelled',
                readAt: null,
                createdAt: '2026-12-11T06:00:00.000Z',
                payload,
              },
              {
                id: 'n3',
                type: 'booking_reminder',
                readAt: null,
                createdAt: '2026-12-11T06:00:00.000Z',
                payload: { ...payload, kind: '15m' },
              },
            ],
          },
        }),
        'POST /api/notifications/n1/read': () => ({ body: {} }),
        'GET /api/notifications/unread-count': () => ({ body: { unreadCount: 0 } }),
      }),
    );
    const user = userEvent.setup();
    const router = renderApp('/member/notifications');
    expect(
      await screen.findByText(/Kabir booked Sat 12 Dec, 6:30\s?PM for you both\./i),
    ).toBeInTheDocument();
    expect(screen.getByText(/Kabir cancelled the session on Sat 12 Dec/i)).toBeInTheDocument();
    expect(screen.getByText(/starts in 15 minutes/i)).toBeInTheDocument();
    await user.click(screen.getByText(/Kabir booked/));
    await waitFor(() => expect(router.state.location.pathname).toBe('/member/book'));
  });
});
