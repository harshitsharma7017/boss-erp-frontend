import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { todayIst } from '../../lib/dates';
import { asRole, mockFetch, renderApp } from '../../test/render';

afterEach(() => vi.unstubAllGlobals());

const TODAY = todayIst();
const board = {
  date: TODAY,
  rows: [
    {
      trainerId: 'n',
      firstName: 'Neha',
      shiftCode: 'MORNING',
      segments: [
        {
          segment: 0,
          start: '06:00',
          end: '12:00',
          status: 'late',
          scannedAt: '2026-12-10T00:38:00.000Z',
          lateMinutes: 8,
        },
      ],
    },
    {
      trainerId: 'a',
      firstName: 'Amit',
      shiftCode: 'SPLIT',
      segments: [
        {
          segment: 0,
          start: '06:00',
          end: '10:00',
          status: 'on_time',
          scannedAt: '2026-12-10T00:25:00.000Z',
          lateMinutes: 0,
        },
        {
          segment: 1,
          start: '17:00',
          end: '21:00',
          status: 'not_yet',
          scannedAt: null,
          lateMinutes: 0,
        },
      ],
    },
    {
      trainerId: 'r',
      firstName: 'Rahul',
      shiftCode: 'MORNING',
      segments: [
        {
          segment: 0,
          start: '06:00',
          end: '12:00',
          status: 'missed',
          scannedAt: null,
          lateMinutes: 0,
        },
      ],
    },
    { trainerId: 'v', firstName: 'Vikram', shiftCode: null, segments: [] },
  ],
};

const handlers = (role: 'owner' | 'admin') => ({
  ...asRole(role),
  [`GET /api/attendance?date=${TODAY}`]: () => ({ body: board }),
  'GET /api/attendance/qr': () => ({
    body: { payload: 'BOSS1.main.abc', svg: '<svg xmlns="http://www.w3.org/2000/svg"></svg>' },
  }),
});

describe('A6 attendance board', () => {
  it('shows statuses as text for each segment, with scan time and minutes late (R-11, R-13)', async () => {
    mockFetch(handlers('owner'));
    renderApp('/admin/attendance');
    const neha = (await screen.findByRole('rowheader', { name: 'Neha' })).closest('tr')!;
    expect(within(neha).getByText('Late')).toBeInTheDocument();
    expect(within(neha).getByText(/Scanned 06:08, 8 min late/)).toBeInTheDocument();
    const amit = screen.getByRole('rowheader', { name: 'Amit' }).closest('tr')!;
    expect(within(amit).getByText('On time')).toBeInTheDocument();
    expect(within(amit).getByText('Not yet')).toBeInTheDocument();
    const rahul = screen.getByRole('rowheader', { name: 'Rahul' }).closest('tr')!;
    expect(within(rahul).getByText('Missed')).toBeInTheDocument();
    const vikram = screen.getByRole('rowheader', { name: 'Vikram' }).closest('tr')!;
    expect(within(vikram).getByText('No shift')).toBeInTheDocument();
  });

  it('requests another day when the date changes', async () => {
    const fetchMock = mockFetch({
      ...handlers('owner'),
      'GET /api/attendance?date=2026-12-01': () => ({ body: { date: '2026-12-01', rows: [] } }),
    });
    renderApp('/admin/attendance');
    await screen.findByRole('rowheader', { name: 'Neha' });
    const input = screen.getByLabelText('Day');
    fireEvent.change(input, { target: { value: '2026-12-01' } });
    await waitFor(() =>
      expect(fetchMock.mock.calls.some(([u]) => String(u).endsWith('date=2026-12-01'))).toBe(true),
    );
    expect(await screen.findByText('No trainers.')).toBeInTheDocument();
  });

  it('owner can open the gym QR code and print it', async () => {
    const print = vi.fn();
    vi.stubGlobal('print', print);
    mockFetch(handlers('owner'));
    renderApp('/admin/attendance');
    await userEvent.click(await screen.findByRole('button', { name: 'Show gym QR' }));
    const sheet = await screen.findByRole('dialog');
    expect(await within(sheet).findByRole('img', { name: 'Gym QR code' })).toHaveAttribute(
      'src',
      expect.stringContaining('data:image/svg+xml'),
    );
    await userEvent.click(within(sheet).getByRole('button', { name: 'Print' }));
    expect(print).toHaveBeenCalled();
  });

  it('admin sees the board but not the QR button', async () => {
    mockFetch(handlers('admin'));
    renderApp('/admin/attendance');
    await screen.findByRole('rowheader', { name: 'Neha' });
    expect(screen.queryByRole('button', { name: 'Show gym QR' })).not.toBeInTheDocument();
  });
});

describe('G5 summary and filters', () => {
  it('counts trainers per status and filters by name and status', async () => {
    mockFetch(handlers('owner'));
    const user = userEvent.setup();
    renderApp('/admin/attendance');
    const summary = await screen.findByRole('region', { name: 'Attendance summary' });
    // Amit on time, Neha late, Rahul missed; Vikram has no shift and is not counted.
    for (const [label, n] of [
      ['On time', '1'],
      ['Late', '1'],
      ['Missed', '1'],
      ['Not yet', '0'],
    ] as const) {
      const tile = within(summary).getByText(label).parentElement!.parentElement!;
      expect(within(tile).getByText(n)).toBeInTheDocument();
    }
    await user.type(screen.getByRole('searchbox', { name: 'Search trainer' }), 'ne');
    expect(screen.getByRole('rowheader', { name: 'Neha' })).toBeInTheDocument();
    expect(screen.queryByRole('rowheader', { name: 'Amit' })).not.toBeInTheDocument();
    await user.clear(screen.getByRole('searchbox', { name: 'Search trainer' }));
    await user.selectOptions(screen.getByLabelText('Filter by status'), 'missed');
    expect(screen.getByRole('rowheader', { name: 'Rahul' })).toBeInTheDocument();
    expect(screen.queryByRole('rowheader', { name: 'Neha' })).not.toBeInTheDocument();
  });
});
