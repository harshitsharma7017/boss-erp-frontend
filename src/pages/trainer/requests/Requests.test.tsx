import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { asRole, mockFetch, renderApp } from '../../../test/render';

afterEach(() => vi.unstubAllGlobals());

const request = (over: object) => ({
  id: 'r1',
  trainerId: '1',
  trainerName: 'Test',
  type: 'swap',
  date: '2026-12-14',
  swapWithId: 's',
  swapWithName: 'Sana',
  reason: 'family event',
  status: 'pending',
  decidedAt: null,
  decisionNote: null,
  createdAt: '2026-12-10T05:00:00.000Z',
  ...over,
});
const csrf = { 'GET /api/auth/csrf': () => ({ body: { csrfToken: 'x' } }) };

describe('T2 requests tab (R-09)', () => {
  it('lists requests with status badges and cancels a pending one', async () => {
    const fetchMock = mockFetch({
      ...asRole('trainer'),
      ...csrf,
      'GET /api/requests/mine': () => ({
        body: {
          requests: [
            request({}),
            request({
              id: 'r2',
              type: 'day_off',
              status: 'declined',
              decisionNote: 'Busy week',
              swapWithName: null,
            }),
          ],
        },
      }),
      'POST /api/requests/r1/cancel': () => ({
        body: { request: request({ status: 'cancelled' }) },
      }),
    });
    renderApp('/trainer/requests');
    expect(await screen.findByText('Pending')).toBeInTheDocument();
    expect(screen.getByText('Declined')).toBeInTheDocument();
    expect(screen.getByText('with Sana')).toBeInTheDocument();
    expect(screen.getByText('Owner note: Busy week')).toBeInTheDocument();
    // Only the pending request can be cancelled.
    const cancel = screen.getAllByRole('button', { name: 'Cancel request' });
    expect(cancel).toHaveLength(1);
    await userEvent.click(cancel[0]!);
    await waitFor(() =>
      expect(fetchMock.mock.calls.some(([u]) => String(u).endsWith('/requests/r1/cancel'))).toBe(
        true,
      ),
    );
  });

  it('shows the empty state and a link to the new request form', async () => {
    mockFetch({
      ...asRole('trainer'),
      'GET /api/requests/mine': () => ({ body: { requests: [] } }),
    });
    renderApp('/trainer/requests');
    expect(await screen.findByText('No requests yet.')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'New request' })).toHaveAttribute(
      'href',
      '/trainer/requests/new',
    );
  });
});

describe('T3 new request', () => {
  const partners = {
    'GET /api/requests/partners': () => ({
      body: {
        trainers: [
          { id: 's1', firstName: 'Sana' },
          { id: 'v1', firstName: 'Vikram' },
        ],
      },
    }),
  };

  it('sends a swap with a partner and returns to the list', async () => {
    const fetchMock = mockFetch({
      ...asRole('trainer'),
      ...csrf,
      ...partners,
      'GET /api/requests/mine': () => ({ body: { requests: [] } }),
      'POST /api/requests': () => ({ status: 201, body: { request: request({}) } }),
    });
    const router = renderApp('/trainer/requests/new');
    await screen.findByRole('option', { name: 'Sana' });
    await userEvent.selectOptions(screen.getByLabelText('Swap with'), 'Sana');
    await userEvent.type(screen.getByLabelText(/Reason/), 'wedding');
    await userEvent.click(screen.getByRole('button', { name: 'Send request' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/trainer/requests'));
    const call = fetchMock.mock.calls.find(
      ([u, i]) => String(u).endsWith('/requests') && i?.method === 'POST',
    )!;
    expect(JSON.parse(String(call[1]!.body))).toMatchObject({
      type: 'swap',
      swapWithId: 's1',
      reason: 'wedding',
    });
  });

  it('defaults to letting the owner choose, and hides the partner for a day off', async () => {
    mockFetch({ ...asRole('trainer'), ...partners });
    renderApp('/trainer/requests/new');
    const partner = await screen.findByLabelText('Swap with');
    expect(partner).toHaveValue('');
    expect(screen.getByRole('option', { name: 'Let the owner choose' })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('radio', { name: 'Day off' }));
    expect(screen.queryByLabelText('Swap with')).not.toBeInTheDocument();
  });

  it('limits the date to today and the next 90 days and the reason to 280 characters', async () => {
    mockFetch({ ...asRole('trainer'), ...partners });
    renderApp('/trainer/requests/new');
    const date = await screen.findByLabelText('Day');
    expect(date).toHaveAttribute('min');
    expect(date).toHaveAttribute('max');
    expect(screen.getByLabelText(/Reason/)).toHaveAttribute('maxlength', '280');
  });

  it('shows the server error for a duplicate pending request', async () => {
    mockFetch({
      ...asRole('trainer'),
      ...csrf,
      ...partners,
      'POST /api/requests': () => ({
        status: 409,
        body: { error: { code: 'duplicate_pending_request', message: 'dup' } },
      }),
    });
    renderApp('/trainer/requests/new');
    await userEvent.type(await screen.findByLabelText(/Reason/), 'again');
    await userEvent.click(screen.getByRole('button', { name: 'Send request' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'You already have a pending request for that day.',
    );
  });
});
