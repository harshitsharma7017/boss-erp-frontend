import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { asRole, mockFetch, renderApp } from '../../test/render';
import { WEEK, rosterWeek } from '../../test/rosterFixtures';

afterEach(() => vi.unstubAllGlobals());

const roster = { [`GET /api/roster?week=${WEEK}`]: () => ({ body: rosterWeek() }) };

describe('A2 roster grid', () => {
  it('shows hours with danger, near-limit and cover text from the API', async () => {
    mockFetch({ ...asRole('owner'), ...roster });
    renderApp(`/admin/roster?week=${WEEK}`);
    const amit = (await screen.findByRole('rowheader', { name: /^Amit/ })).closest('tr')!;
    expect(within(amit).getByText(/56 h/)).toBeInTheDocument();
    expect(within(amit).getByText('Over 48 h')).toBeInTheDocument();
    const neha = screen.getByRole('rowheader', { name: /^Neha/ }).closest('tr')!;
    expect(within(neha).getByText('near 48 h')).toBeInTheDocument();
    const short = document.getElementById('cover-2026-12-08-MORNING')!;
    expect(short).toHaveTextContent('3 needed / 2 on floor');
    expect(short).toHaveTextContent('Short');
    const fine = document.getElementById('cover-2026-12-09-MORNING')!;
    expect(fine).not.toHaveTextContent('Short');
  });

  it('shows a gap as Unassigned with a text label', async () => {
    mockFetch({ ...asRole('owner'), ...roster });
    renderApp(`/admin/roster?week=${WEEK}`);
    await screen.findByRole('rowheader', { name: /^Rahul/ });
    const gap = document.getElementById('cell-rahul-2026-12-08')!;
    expect(gap).toHaveTextContent('Unassigned');
    expect(document.getElementById('cell-amit-2026-12-07')).toHaveTextContent('Split');
  });

  it('admin sees the grid read-only', async () => {
    mockFetch({ ...asRole('admin'), ...roster });
    renderApp(`/admin/roster?week=${WEEK}`);
    await screen.findByRole('rowheader', { name: /^Amit/ });
    expect(document.querySelectorAll('td button')).toHaveLength(0);
    expect(screen.getByText(/View only/)).toBeInTheDocument();
  });
});

describe('A3 shift picker', () => {
  const csrf = { 'GET /api/auth/csrf': () => ({ body: { csrfToken: 'tok' } }) };

  function putHandler(calls: Record<string, unknown>[]) {
    return (_url: string, init?: RequestInit) => {
      const body = JSON.parse(String(init?.body)) as Record<string, unknown>;
      calls.push(body);
      const week = rosterWeek();
      week.entries = week.entries.filter((e) => !(e.trainerId === 'rahul' && e.date === body.date));
      week.entries.push({
        id: 'new',
        trainerId: 'rahul',
        date: String(body.date),
        shiftCode: body.shiftCode as 'MORNING',
        segments: [],
        note: null,
        updatedAt: '2026-12-10T00:00:00.000Z',
      });
      week.trainers[2]!.minutes = 2910; // the server recalculated this
      return { body: { entry: week.entries.at(-1), week } };
    };
  }

  it('owner picks a shift: sends the request and re-renders from the response', async () => {
    const calls: Record<string, unknown>[] = [];
    mockFetch({
      ...asRole('owner'),
      ...roster,
      ...csrf,
      'PUT /api/roster/entries': putHandler(calls),
    });
    const user = userEvent.setup();
    renderApp(`/admin/roster?week=${WEEK}`);
    await user.click(await screen.findByRole('button', { name: /Rahul, .*Tue.*Unassigned/ }));
    const dialog = screen.getByRole('dialog');
    await user.click(within(dialog).getByLabelText('Evening'));
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('48.5 h')).toBeInTheDocument();
    expect(calls).toEqual([
      { trainerId: 'rahul', date: '2026-12-08', shiftCode: 'EVENING', note: null },
    ]);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('custom times send segments; two quick picks end on the second (R-14)', async () => {
    const calls: Record<string, unknown>[] = [];
    mockFetch({
      ...asRole('owner'),
      ...roster,
      ...csrf,
      'PUT /api/roster/entries': putHandler(calls),
    });
    const user = userEvent.setup();
    renderApp(`/admin/roster?week=${WEEK}`);
    const open = async () => {
      await user.click(await screen.findByRole('button', { name: /Rahul, .*Tue/ }));
      return screen.getByRole('dialog');
    };
    let dialog = await open();
    await user.click(within(dialog).getByLabelText('Morning'));
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));
    dialog = await open();
    await user.click(within(dialog).getByLabelText('Custom times'));
    await user.selectOptions(within(dialog).getByLabelText('End 1'), '14:30');
    await user.click(within(dialog).getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(calls).toHaveLength(2));
    expect(calls.map((c) => c.shiftCode)).toEqual(['MORNING', 'CUSTOM']);
    expect(calls[1]).toMatchObject({ segments: [{ start: '06:00', end: '14:30' }] });
    await waitFor(() =>
      expect(document.getElementById('cell-rahul-2026-12-08')).not.toHaveAttribute('aria-busy'),
    );
  });

  it('admin cannot open the picker', async () => {
    mockFetch({ ...asRole('admin'), ...roster });
    renderApp(`/admin/roster?week=${WEEK}`);
    await screen.findByRole('rowheader', { name: /^Amit/ });
    expect(screen.queryByRole('button', { name: /Rahul, / })).toBeNull();
  });
});

describe('A4 flags panel', () => {
  it('lists every flag as text, and clicking one focuses its cell', async () => {
    mockFetch({ ...asRole('admin'), ...roster });
    const user = userEvent.setup();
    renderApp(`/admin/roster?week=${WEEK}`);
    const panel = await screen.findByRole('region', { name: 'Flags' });
    const buttons = within(panel).getAllByRole('button');
    expect(buttons.map((b) => b.textContent?.trim())).toEqual([
      '8 Tue Morning: 3 needed / 2 on floor',
      'Amit is over 48 h (56 h)',
      'Amit has no weekly off',
      'Rahul has no shift on 8 Tue',
    ]);
    await user.click(buttons[0]!);
    expect(document.getElementById('cover-2026-12-08-MORNING')).toHaveFocus();
    await user.click(buttons[3]!);
    expect(document.getElementById('cell-rahul-2026-12-08')).toHaveFocus();
    await user.click(buttons[1]!);
    expect(document.getElementById('cell-amit-2026-12-07')).toHaveFocus();
  });

  it('shows an empty state when the week has no flags', async () => {
    mockFetch({
      ...asRole('owner'),
      [`GET /api/roster?week=${WEEK}`]: () => ({ body: { ...rosterWeek(), flags: [] } }),
    });
    renderApp(`/admin/roster?week=${WEEK}`);
    expect(await screen.findByText('No flags this week.')).toBeInTheDocument();
  });
});

describe('Stitch roster extras', () => {
  const types = {
    'GET /api/shift-types': () => ({
      body: {
        shiftTypes: [
          {
            id: '1',
            code: 'MORNING',
            name: 'Morning',
            segments: [{ start: '06:00', end: '12:00' }],
            active: true,
          },
          { id: '2', code: 'OFF', name: 'Off', segments: [], active: true },
        ],
      },
    }),
  };

  it('shows KPIs counted from API fields, inline trainer badges and the real legend times', async () => {
    mockFetch({ ...asRole('owner'), ...roster, ...types });
    renderApp(`/admin/roster?week=${WEEK}`);
    expect(await screen.findByText('Total scheduled')).toBeInTheDocument();
    expect(screen.getByText('107 h')).toBeInTheDocument(); // 3360 + 2700 + 360 minutes = 107 h, summed for display
    expect(screen.getByText('1 block short')).toBeInTheDocument();
    const amit = screen.getByRole('rowheader', { name: /^Amit/ });
    expect(within(amit).getByText('>48h cap')).toBeInTheDocument();
    expect(within(amit).getByText('No day off')).toBeInTheDocument();
    expect(await screen.findByText('(06:00–12:00)')).toBeInTheDocument();
    expect(screen.getAllByText('+ Assign').length).toBeGreaterThan(0);
  });

  it('filters by trainer and by shift type on the client', async () => {
    mockFetch({ ...asRole('owner'), ...roster });
    const user = userEvent.setup();
    renderApp(`/admin/roster?week=${WEEK}`);
    await screen.findByRole('rowheader', { name: /^Amit/ });
    await user.selectOptions(screen.getByLabelText('Filter by trainer'), 'neha');
    expect(screen.queryByRole('rowheader', { name: /^Amit/ })).not.toBeInTheDocument();
    expect(screen.getByRole('rowheader', { name: /^Neha/ })).toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText('Filter by trainer'), 'all');
    await user.selectOptions(screen.getByLabelText('Filter by shift type'), 'SPLIT');
    expect(screen.getByRole('rowheader', { name: /^Amit/ })).toBeInTheDocument();
    expect(screen.queryByRole('rowheader', { name: /^Neha/ })).not.toBeInTheDocument();
  });

  it('focuses the cover row named by the focus link from the Overview', async () => {
    mockFetch({ ...asRole('admin'), ...roster });
    renderApp(`/admin/roster?week=${WEEK}&focus=cover-2026-12-08-MORNING`);
    await screen.findByRole('rowheader', { name: /^Amit/ });
    await waitFor(() => expect(document.getElementById('cover-2026-12-08-MORNING')).toHaveFocus());
  });
});
