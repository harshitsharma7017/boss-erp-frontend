import { screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { addDays, thisWeekStart, todayIst } from '../../../lib/dates';
import { asRole, mockFetch, renderApp } from '../../../test/render';

afterEach(() => vi.unstubAllGlobals());

const week = thisWeekStart();
const today = todayIst();

const days = Array.from({ length: 7 }, (_, i) => {
  const date = addDays(week, i);
  const off = i === 6;
  return {
    date,
    shiftCode: off ? 'OFF' : 'MORNING',
    segments: off ? [] : [{ start: '06:00', end: '14:00' }],
    note: null,
  };
});
const remainingExpected = days.filter((d) => d.date > today && d.shiftCode !== 'OFF').length;

const handlers = (extra = {}) => ({
  ...asRole('trainer'),
  [`GET /api/roster/me?week=${week}`]: () => ({ body: { weekStart: week, days, minutes: 2280 } }),
  'GET /api/attendance/me': () => ({
    body: {
      date: today,
      shiftCode: 'MORNING',
      segments: [
        {
          segment: 0,
          start: '06:00',
          end: '14:00',
          status: 'on_time',
          scannedAt: '2026-12-10T00:26:00.000Z',
          lateMinutes: 0,
        },
      ],
    },
  }),
  'GET /api/requests/mine': () => ({
    body: {
      requests: [
        {
          id: 'r',
          trainerId: 't',
          trainerName: 'Test',
          type: 'swap',
          date: today,
          swapWithId: null,
          swapWithName: 'Priya',
          reason: 'x',
          status: 'pending',
          decidedAt: null,
          decisionNote: null,
          createdAt: '2026-12-09T00:00:00.000Z',
        },
      ],
    },
  }),
  'GET /api/notifications?limit=4': () => ({
    body: {
      items: [
        {
          id: 'n',
          type: 'shift_changed',
          payload: { cause: 'roster_edit', date: today, shiftCode: 'EVENING', segments: [] },
          readAt: null,
          createdAt: '2026-12-10T00:00:00.000Z',
        },
      ],
      nextCursor: null,
      unreadCount: 1,
    },
  }),
  'GET /api/notifications/unread-count': () => ({ body: { unreadCount: 1 } }),
  ...extra,
});

describe('Trainer overview', () => {
  it('shows today, API hours, a shift count (not hours) for what remains, requests and notifications', async () => {
    mockFetch(handlers());
    renderApp('/trainer/overview');
    expect(await screen.findByRole('heading', { name: 'Welcome back, Test' })).toBeInTheDocument();
    expect(await screen.findByText('38 h')).toBeInTheDocument(); // 2280 minutes from the API
    expect(screen.getAllByText('06:00–14:00').length).toBeGreaterThan(0);
    expect(screen.getByText(/Checked in at 05:56/)).toBeInTheDocument();
    expect(
      screen.getByText(`${remainingExpected} ${remainingExpected === 1 ? 'shift' : 'shifts'}`),
    ).toBeInTheDocument();
    expect(
      screen.getByText('On time', { selector: 'span[class*="statValue"]' }),
    ).toBeInTheDocument();

    const history = screen.getByRole('region', { name: 'My request history' });
    expect(within(history).getByText('Pending')).toBeInTheDocument();
    expect(within(history).getByText(/with Priya/)).toBeInTheDocument();
    const notes = screen.getByRole('region', { name: 'Notifications' });
    expect(within(notes).getByText(/changed to Evening/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Request swap / off' })).toHaveAttribute(
      'href',
      '/trainer/requests/new',
    );
  });

  it('shows an error with Retry when loading fails', async () => {
    mockFetch({ ...asRole('trainer') });
    renderApp('/trainer/overview');
    expect((await screen.findAllByRole('alert'))[0]).toHaveTextContent(
      'Could not load your overview.',
    );
  });
});
