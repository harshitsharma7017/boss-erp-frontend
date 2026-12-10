import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { RequestDto, RequestImpact } from '@contract';
import { asRole, mockFetch, renderApp } from '../../test/render';
import { WEEK, rosterWeek } from '../../test/rosterFixtures';

afterEach(() => vi.unstubAllGlobals());

const morning = { start: '06:00', end: '12:00' };
const snap = (shiftCode: 'MORNING' | 'OFF', segments = [morning]) => ({
  shiftCode,
  shiftTypeId: null,
  segments: shiftCode === 'OFF' ? [] : segments,
  note: null,
});

const request = (over: Partial<RequestDto> = {}): RequestDto => ({
  id: 'r1',
  trainerId: 'neha',
  trainerName: 'Neha',
  type: 'swap',
  date: '2026-12-08',
  swapWithId: null,
  swapWithName: null,
  reason: 'family event',
  status: 'pending',
  decidedAt: null,
  decisionNote: null,
  createdAt: '2026-12-10T05:00:00.000Z',
  ...over,
});

const impact = (): RequestImpact => ({
  date: '2026-12-08',
  changes: [
    {
      trainerId: 'neha',
      firstName: 'Neha',
      date: '2026-12-08',
      before: snap('MORNING'),
      after: snap('OFF'),
    },
    {
      trainerId: 'rahul',
      firstName: 'Rahul',
      date: '2026-12-08',
      before: snap('OFF'),
      after: snap('MORNING'),
    },
  ],
  cover: [
    {
      block: 'MORNING',
      required: 3,
      onFloorBefore: 2,
      onFloorAfter: 2,
      shortBefore: true,
      shortAfter: true,
    },
    {
      block: 'EVENING',
      required: 3,
      onFloorBefore: 3,
      onFloorAfter: 3,
      shortBefore: false,
      shortAfter: false,
    },
  ],
  hours: [
    { trainerId: 'neha', firstName: 'Neha', before: 2700, after: 2340 },
    { trainerId: 'rahul', firstName: 'Rahul', before: 360, after: 720 },
  ],
  flagsAdded: [{ type: 'GAP', trainerId: 'neha', date: '2026-12-08' }],
  flagsRemoved: [{ type: 'GAP', trainerId: 'rahul', date: '2026-12-08' }],
});

const base = (pending: RequestDto[]) => ({
  ...asRole('owner'),
  'GET /api/requests?status=pending': () => ({ body: { requests: pending } }),
  [`GET /api/roster?week=${WEEK}`]: () => ({ body: rosterWeek() }),
  'GET /api/auth/csrf': () => ({ body: { csrfToken: 'x' } }),
});

describe('A5 requests', () => {
  it('requires the owner to choose a partner for a swap, then shows the impact and approves', async () => {
    const week = {
      ...rosterWeek(),
      trainers: rosterWeek().trainers.map((t) => ({ ...t, minutes: 1 })),
    };
    const fetchMock = mockFetch({
      ...base([request()]),
      'GET /api/requests/r1/preview?swapWithId=rahul': () => ({ body: impact() }),
      'POST /api/requests/r1/approve': () => ({
        body: { request: request({ status: 'approved' }), week, impact: impact() },
      }),
    });
    renderApp('/admin/requests');
    await userEvent.click(await screen.findByRole('button', { name: /^Approve:/ }));

    const sheet = await screen.findByRole('dialog');
    const approve = within(sheet).getByRole('button', { name: 'Approve request' });
    expect(approve).toBeDisabled();
    expect(
      within(sheet).getByText('Choose who to swap with before approving.'),
    ).toBeInTheDocument();
    // The requester is not offered as a partner.
    await within(sheet).findByRole('option', { name: 'Rahul' });
    expect(within(sheet).queryByRole('option', { name: 'Neha' })).not.toBeInTheDocument();

    await userEvent.selectOptions(within(sheet).getByLabelText('Swap with'), 'Rahul');
    expect(await within(sheet).findByText('What changes')).toBeInTheDocument();
    expect(within(sheet).getByText('45 h → 39 h')).toBeInTheDocument();
    expect(within(sheet).getByText('6 h → 12 h')).toBeInTheDocument();
    expect(within(sheet).getByText(/2 to 2 on floor \(needs 3\)/)).toBeInTheDocument();
    expect(within(sheet).getByText('New flags')).toBeInTheDocument();
    expect(within(sheet).getByText('Flags cleared')).toBeInTheDocument();
    await waitFor(() => expect(approve).toBeEnabled());

    await userEvent.type(within(sheet).getByLabelText(/Note to the trainer/), 'Enjoy');
    await userEvent.click(approve);
    await waitFor(() =>
      expect(screen.getByRole('status')).toHaveTextContent(
        'Request approved. The roster is updated.',
      ),
    );
    const call = fetchMock.mock.calls.find(([u]) => String(u).endsWith('/requests/r1/approve'))!;
    expect(JSON.parse(String(call[1]!.body))).toEqual({ note: 'Enjoy', swapWithId: 'rahul' });
  });

  it('previews a day off straight away and declines with a note', async () => {
    const fetchMock = mockFetch({
      ...base([request({ type: 'day_off' })]),
      'GET /api/requests/r1/preview': () => ({ body: impact() }),
      'POST /api/requests/r1/decline': () => ({
        body: { request: request({ status: 'declined' }) },
      }),
    });
    renderApp('/admin/requests');
    await userEvent.click(await screen.findByRole('button', { name: /^Approve:/ }));
    const sheet = await screen.findByRole('dialog');
    expect(within(sheet).queryByLabelText('Swap with')).not.toBeInTheDocument();
    await within(sheet).findByText('What changes');
    await userEvent.type(within(sheet).getByLabelText(/Note to the trainer/), 'Short staffed');
    await userEvent.click(within(sheet).getByRole('button', { name: 'Decline request' }));
    await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Request declined.'));
    const call = fetchMock.mock.calls.find(([u]) => String(u).endsWith('/requests/r1/decline'))!;
    expect(JSON.parse(String(call[1]!.body))).toEqual({ note: 'Short staffed' });
  });

  it('pre-selects the partner the trainer named and shows server errors', async () => {
    mockFetch({
      ...base([request({ swapWithId: 'rahul', swapWithName: 'Rahul' })]),
      'GET /api/requests/r1/preview?swapWithId=rahul': () => ({ body: impact() }),
      'POST /api/requests/r1/approve': () => ({
        status: 409,
        body: { error: { code: 'request_date_passed', message: 'x' } },
      }),
    });
    renderApp('/admin/requests');
    expect(await screen.findByText(/with Rahul/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /^Approve:/ }));
    const sheet = await screen.findByRole('dialog');
    await within(sheet).findByText('What changes');
    await userEvent.click(within(sheet).getByRole('button', { name: 'Approve request' }));
    expect(await within(sheet).findByRole('alert')).toHaveTextContent(
      'That day has passed. You can only decline it.',
    );
  });

  it('shows an empty state, and admins cannot open the page', async () => {
    mockFetch(base([]));
    renderApp('/admin/requests');
    expect(await screen.findByText('No pending requests.')).toBeInTheDocument();
  });
});

describe('A5 access', () => {
  it('redirects an admin away', async () => {
    mockFetch({
      ...asRole('admin'),
      [`GET /api/roster?week=${WEEK}`]: () => ({ body: rosterWeek() }),
    });
    const router = renderApp('/admin/requests');
    await waitFor(() => expect(router.state.location.pathname).toBe('/admin/overview'));
  });
});

describe('G6 tabs and decision flow', () => {
  it('Decline opens the decision sheet too; nothing is decided directly', async () => {
    const fetchMock = mockFetch({
      ...base([request({ type: 'day_off' })]),
      'GET /api/requests/r1/preview': () => ({ body: impact() }),
    });
    renderApp('/admin/requests');
    await userEvent.click(await screen.findByRole('button', { name: /^Decline:/ }));
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    expect(fetchMock.mock.calls.some(([u]) => /\/(approve|decline)$/.test(String(u)))).toBe(false);
  });

  it('filters pending requests by type and shows decided ones under All history', async () => {
    const fetchMock = mockFetch({
      ...base([request(), request({ id: 'r2', type: 'day_off', trainerName: 'Rahul' })]),
      'GET /api/requests?status=approved': () => ({
        body: { requests: [request({ id: 'r3', status: 'approved', trainerName: 'Amit' })] },
      }),
      'GET /api/requests?status=declined': () => ({
        body: {
          requests: [
            request({ id: 'r4', status: 'declined', trainerName: 'Sana', decisionNote: 'busy' }),
          ],
        },
      }),
      'GET /api/requests?status=cancelled': () => ({ body: { requests: [] } }),
    });
    const user = userEvent.setup();
    renderApp('/admin/requests');
    await screen.findByText('Neha');
    await user.click(screen.getByRole('tab', { name: 'Day-off requests' }));
    expect(screen.queryByText('Neha')).not.toBeInTheDocument();
    expect(screen.getByText('Rahul')).toBeInTheDocument();
    // History is only fetched when opened, and decided requests have no action buttons.
    expect(fetchMock.mock.calls.some(([u]) => String(u).includes('status=approved'))).toBe(false);
    await user.click(screen.getByRole('tab', { name: 'All history' }));
    expect(await screen.findByText('Amit')).toBeInTheDocument();
    expect(screen.getByText('Sana')).toBeInTheDocument();
    expect(screen.getByText(/Owner note: busy/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Approve:/ })).not.toBeInTheDocument();
  });
});
