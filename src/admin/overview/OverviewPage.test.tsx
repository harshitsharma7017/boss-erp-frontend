import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { AttendanceBoard, RequestDto } from '@contract';
import { thisWeekStart, todayIst } from '../../lib/dates';
import { asRole, mockFetch, renderApp } from '../../test/render';
import { rosterWeek } from '../../test/rosterFixtures';

afterEach(() => vi.unstubAllGlobals());

const WEEK = thisWeekStart();
const seg = (status: 'on_time' | 'late' | 'missed' | 'not_yet', lateMinutes = 0) => ({
  segment: 0,
  start: '06:00',
  end: '12:00',
  status,
  scannedAt: status === 'on_time' || status === 'late' ? `${todayIst()}T00:40:00.000Z` : null,
  lateMinutes,
});
const board: AttendanceBoard = {
  date: todayIst(),
  rows: [
    { trainerId: 'a', firstName: 'Amit', shiftCode: 'MORNING', segments: [seg('on_time')] },
    { trainerId: 'n', firstName: 'Neha', shiftCode: 'MORNING', segments: [seg('late', 12)] },
    { trainerId: 'r', firstName: 'Rahul', shiftCode: 'MORNING', segments: [seg('missed')] },
  ],
};
const pending: RequestDto = {
  id: 'r1',
  trainerId: 'neha',
  trainerName: 'Neha',
  type: 'day_off',
  date: '2026-12-15',
  swapWithId: null,
  swapWithName: null,
  reason: 'family',
  status: 'pending',
  decidedAt: null,
  decisionNote: null,
  createdAt: '2026-12-10T05:00:00.000Z',
};
const data = {
  [`GET /api/roster?week=${WEEK}`]: () => ({ body: { ...rosterWeek(), weekStart: WEEK } }),
  [`GET /api/attendance?date=${todayIst()}`]: () => ({ body: board }),
  'GET /api/requests?status=pending': () => ({ body: { requests: [pending] } }),
};

describe('admin overview', () => {
  it('counts what the API returned: check-ins, attendance, coverage and alerts', async () => {
    mockFetch({ ...asRole('owner'), ...data });
    renderApp('/admin/overview');
    expect(await screen.findByText('2 / 3')).toBeInTheDocument(); // checked in / scheduled
    expect(screen.getByText('67%')).toBeInTheDocument(); // 2 of 3 segments present
    expect(screen.getByText('1 late • 1 missed')).toBeInTheDocument();
    const attention = screen.getByRole('region', { name: 'Attention required' });
    expect(within(attention).getByText(/Understaffed/)).toBeInTheDocument();
    expect(within(attention).getByText(/3 needed \/ 2 on floor/)).toBeInTheDocument();
    expect(within(attention).getByText('Late check-in: Neha')).toBeInTheDocument();
    expect(within(attention).getByText('Missed shift: Rahul')).toBeInTheDocument();
  });

  it('Approve opens the decision sheet; nothing is approved directly', async () => {
    const fetchMock = mockFetch({
      ...asRole('owner'),
      ...data,
      'GET /api/roster?week=2026-12-14': () => ({ body: rosterWeek() }),
    });
    const user = userEvent.setup();
    renderApp('/admin/overview');
    await user.click(await screen.findByRole('button', { name: 'Approve: Neha' }));
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Approve request' })).toBeInTheDocument();
    expect(fetchMock.mock.calls.some(([u]) => String(u).includes('/approve'))).toBe(false);
  });

  it('admin has no pending-approval card, no requests call and no gym QR button', async () => {
    const fetchMock = mockFetch({ ...asRole('admin'), ...data });
    renderApp('/admin/overview');
    await screen.findByText('2 / 3');
    expect(screen.queryByText('Pending approvals')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Show gym QR' })).not.toBeInTheDocument();
    expect(fetchMock.mock.calls.some(([u]) => String(u).includes('/requests'))).toBe(false);
  });

  it('puts a trainer over the client limit first, with an Add trainer link (ANA-02 UI)', async () => {
    mockFetch({
      ...asRole('owner'),
      ...data,
      'GET /api/admin/trainers/load': () => ({
        body: {
          limit: 1,
          anyOver: true,
          trainers: [
            { trainer: { id: 't1', firstName: 'Rahul', role: 'trainer' }, clients: 2, over: true },
          ],
        },
      }),
    });
    renderApp('/admin/overview');
    const attention = await screen.findByRole('region', { name: 'Attention required' });
    const items = await within(attention).findAllByRole('listitem');
    expect(items[0]).toHaveTextContent(
      'Rahul has 2 clients (limit 1). Add a trainer or move clients.',
    );
    expect(within(items[0]!).getByRole('link', { name: /Add trainer/ })).toHaveAttribute(
      'href',
      '/admin/users?add=trainer',
    );
    // The other alerts are still there.
    expect(within(attention).getByText('Late check-in: Neha')).toBeInTheDocument();
  });
});
