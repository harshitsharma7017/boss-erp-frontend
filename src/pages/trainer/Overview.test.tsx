import { screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { thisWeekStart, todayIst } from '../../lib/dates';
import { asRole, mockFetch, renderApp } from '../../test/render';

afterEach(() => vi.unstubAllGlobals());

const WEEK = thisWeekStart();
const TODAY = todayIst();
const day = (date: string, shiftCode: string | null, segments: object[] = []) => ({
  date,
  shiftCode,
  segments,
  note: null,
});

describe('trainer overview', () => {
  it("shows today's shift and check-in, weekly hours and pending requests from the API", async () => {
    const days = Array.from({ length: 7 }, (_, i) => {
      const d = new Date(`${WEEK}T00:00:00Z`);
      d.setUTCDate(d.getUTCDate() + i);
      const date = d.toISOString().slice(0, 10);
      return date === TODAY
        ? day(date, 'MORNING', [{ start: '06:00', end: '12:00' }])
        : day(date, 'OFF');
    });
    mockFetch({
      ...asRole('trainer'),
      [`GET /api/roster/me?week=${WEEK}`]: () => ({
        body: { weekStart: WEEK, days, minutes: 360 },
      }),
      'GET /api/attendance/me': () => ({
        body: {
          date: TODAY,
          shiftCode: 'MORNING',
          segments: [
            {
              segment: 0,
              start: '06:00',
              end: '12:00',
              status: 'on_time',
              scannedAt: `${TODAY}T00:25:00.000Z`,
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
              type: 'day_off',
              date: TODAY,
              swapWithId: null,
              swapWithName: null,
              reason: 'x',
              status: 'pending',
              decidedAt: null,
              decisionNote: null,
              createdAt: `${TODAY}T00:00:00.000Z`,
            },
          ],
        },
      }),
    });
    renderApp('/trainer/overview');
    const kpis = await screen.findByRole('region', { name: 'Your week at a glance' });
    expect(await within(kpis).findByText('Checked in 05:55')).toBeInTheDocument();
    expect(within(kpis).getByText('On time')).toBeInTheDocument();
    expect(within(kpis).getByText('6 h')).toBeInTheDocument();
    expect(within(kpis).getByText('1 shift scheduled')).toBeInTheDocument();
    expect(await within(kpis).findByText('1')).toBeInTheDocument();
    // Already checked in, so no scan shortcut. Sessions and PT booking have no backend: not shown.
    expect(screen.queryByRole('link', { name: 'Check in' })).not.toBeInTheDocument();
    expect(screen.queryByText(/PT session/i)).not.toBeInTheDocument();
  });
});
