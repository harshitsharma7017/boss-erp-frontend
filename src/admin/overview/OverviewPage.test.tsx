import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { thisWeekStart, todayIst } from '../../lib/dates';
import { rosterWeek } from '../../test/rosterFixtures';
import { asRole, mockFetch, renderApp } from '../../test/render';

afterEach(() => vi.unstubAllGlobals());

const seg = (status: string, extra = {}) => ({
  segment: 0,
  start: '00:00',
  end: '23:30',
  status,
  scannedAt: status === 'not_yet' || status === 'missed' ? null : '2026-12-10T00:30:00.000Z',
  lateMinutes: 0,
  ...extra,
});
const board = () => ({
  date: todayIst(),
  rows: [
    { trainerId: 'amit', firstName: 'Amit', shiftCode: 'MORNING', segments: [seg('on_time')] },
    {
      trainerId: 'neha',
      firstName: 'Neha',
      shiftCode: 'MORNING',
      segments: [seg('late', { lateMinutes: 14 })],
    },
    { trainerId: 'rahul', firstName: 'Rahul', shiftCode: 'MORNING', segments: [seg('missed')] },
  ],
});
const request = {
  id: 'r1',
  trainerId: 'neha',
  trainerName: 'Neha',
  type: 'swap',
  date: '2026-12-12',
  swapWithId: 'amit',
  swapWithName: 'Amit',
  reason: 'Family',
  status: 'pending',
  decidedAt: null,
  decisionNote: null,
  createdAt: '2026-12-09T00:00:00.000Z',
};

const handlers = (role: 'owner' | 'admin') => ({
  ...asRole(role),
  [`GET /api/roster?week=${thisWeekStart()}`]: () => ({ body: rosterWeek() }),
  [`GET /api/attendance?date=${todayIst()}`]: () => ({ body: board() }),
  'GET /api/requests?status=pending': () => ({ body: { requests: [request] } }),
});

describe('Overview', () => {
  it('owner sees KPIs from the API, coverage tiles, availability and real attention actions', async () => {
    mockFetch(handlers('owner'));
    const user = userEvent.setup();
    renderApp('/admin/overview');
    expect(await screen.findByRole('heading', { name: 'Operations overview' })).toBeInTheDocument();
    // 2 of 3 trainers checked in (on time and late); one missed
    expect(await screen.findAllByText('2 / 3')).toHaveLength(2);
    expect(screen.getByText('1 late · 1 missed')).toBeInTheDocument();
    // 1 short cover cell out of 14 blocks
    expect(screen.getByText('92.9%')).toBeInTheDocument();
    expect(screen.getByText('1 block short')).toBeInTheDocument();
    expect(screen.getByText('1 swaps · 0 day-off')).toBeInTheDocument();

    const coverage = screen.getByRole('region', { name: 'Weekly staffing coverage' });
    expect(within(coverage).getByText('1 day understaffed')).toBeInTheDocument();
    expect(within(coverage).getAllByLabelText(/Morning: 3 needed/).length).toBeGreaterThan(0);

    // Availability tabs
    expect(screen.getByRole('tab', { name: 'On floor (2)' })).toBeInTheDocument();
    await user.click(screen.getByRole('tab', { name: 'Unavailable (1)' }));
    expect(screen.getByText('Missed')).toBeInTheDocument();

    // Attention: links to the roster cell, review opens the existing decision sheet with the preview
    const attention = screen.getByRole('region', { name: 'Attention required' });
    const links = within(attention).getAllByRole('link', { name: 'Open in roster' });
    expect(links[0]).toHaveAttribute('href', expect.stringContaining('/admin/roster?week='));
    expect(links[0]).toHaveAttribute('href', expect.stringContaining('focus=cover-'));
    await user.click(within(attention).getByRole('button', { name: 'Review request' }));
    expect(await screen.findByRole('dialog')).toHaveAccessibleName(/Neha/);
  });

  it('owner can start Assign shift: trainer and day, then the shift picker', async () => {
    mockFetch(handlers('owner'));
    const user = userEvent.setup();
    renderApp('/admin/overview');
    await user.click(await screen.findByRole('button', { name: 'Assign shift' }));
    await user.selectOptions(await screen.findByLabelText('Trainer'), 'neha');
    await user.click(screen.getByRole('button', { name: 'Choose shift' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Save' })).toBeInTheDocument());
  });

  it('admin has no pending-requests KPI, no requests call and no Assign shift', async () => {
    const fetchMock = mockFetch(handlers('admin'));
    renderApp('/admin/overview');
    expect(await screen.findByText('Flags this week')).toBeInTheDocument();
    expect(screen.queryByText('Pending requests')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Assign shift' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Review request' })).not.toBeInTheDocument();
    expect(fetchMock.mock.calls.some(([u]) => String(u).includes('/requests'))).toBe(false);
  });

  it('shows an error with Retry when loading fails', async () => {
    mockFetch({ ...asRole('admin') });
    renderApp('/admin/overview');
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load the overview.');
    expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument();
  });
});
