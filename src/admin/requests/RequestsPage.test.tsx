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
    await userEvent.click(await screen.findByRole('button', { name: /Approve/ }));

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
    await userEvent.click(await screen.findByRole('button', { name: /Approve/ }));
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
    await userEvent.click(screen.getByRole('button', { name: /Approve/ }));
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

describe('Stitch requests table', () => {
  it('shows the current shift from the roster and opens the preview from Reject too', async () => {
    mockFetch({
      ...base([request({ date: WEEK })]),
      [`GET /api/roster?week=${WEEK}`]: () => ({ body: rosterWeek() }),
      'GET /api/requests/r1/preview?swapWithId=': () => ({ body: impact() }),
      'GET /api/requests/r1/preview': () => ({ body: impact() }),
    });
    renderApp('/admin/requests');
    const row = (await screen.findByRole('rowheader', { name: /Neha/ })).closest('tr')!;
    expect(within(row).getByText('Swap shift')).toBeInTheDocument();
    expect(await within(row).findByText(/Morning 06:00–12:00/)).toBeInTheDocument();
    expect(within(row).getByText(/Owner chooses partner/)).toBeInTheDocument();
    await userEvent.click(within(row).getByRole('button', { name: /Reject/ }));
    const sheet = await screen.findByRole('dialog');
    expect(within(sheet).getByRole('button', { name: 'Decline request' })).toBeInTheDocument();
    expect(within(sheet).getByRole('button', { name: 'Approve request' })).toBeInTheDocument();
  });

  it('lists decided requests on the Decided tab without actions', async () => {
    mockFetch({
      ...base([]),
      'GET /api/requests?status=approved': () => ({
        body: {
          requests: [request({ status: 'approved', decidedAt: '2026-12-09T00:00:00.000Z' })],
        },
      }),
      'GET /api/requests?status=declined': () => ({ body: { requests: [] } }),
    });
    renderApp('/admin/requests');
    await userEvent.click(await screen.findByRole('tab', { name: 'Decided' }));
    const row = (await screen.findByRole('rowheader', { name: /Neha/ })).closest('tr')!;
    expect(within(row).getByText('Approved')).toBeInTheDocument();
    expect(within(row).queryByRole('button')).not.toBeInTheDocument();
  });
});
