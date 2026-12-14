import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { asRole, mockFetch, renderApp } from '../../test/render';

afterEach(() => vi.unstubAllGlobals());

const ev = (over: Record<string, unknown> = {}) => ({
  id: 'e1',
  title: 'HYROX Bootcamp',
  description: 'Bring water',
  date: '2099-01-02',
  startTime: '06:00',
  endTime: '07:00',
  startsAt: '2099-01-02T00:30:00.000Z',
  endsAt: '2099-01-02T01:30:00.000Z',
  location: 'Boss Gandhipark',
  photo: null,
  status: 'scheduled',
  createdBy: { id: 'o1', firstName: 'Owner', role: 'owner' },
  cancelledAt: null,
  cancelReason: null,
  updatedAt: '2098-12-01T00:00:00.000Z',
  ...over,
});

type H = (url: string, init?: RequestInit) => { status?: number; body: unknown };
const base = (role: 'owner' | 'admin', extra: Record<string, H> = {}) => ({
  ...asRole(role),
  'GET /api/auth/csrf': () => ({ body: { csrfToken: 'x' } }),
  'GET /api/admin/reports/open-count': () => ({ body: { count: 0 } }),
  'GET /api/admin/events?scope=upcoming': () => ({ body: { events: [ev()], nextCursor: null } }),
  'GET /api/admin/events?scope=cancelled': () => ({
    body: {
      events: [ev({ id: 'e2', status: 'cancelled', cancelReason: 'Coach ill' })],
      nextCursor: null,
    },
  }),
  ...extra,
});
const body = (f: ReturnType<typeof mockFetch>, method: string, path: string) =>
  f.mock.calls
    .filter(([u, i]) => String(u) === path && i?.method === method)
    .map(([, i]) => JSON.parse(String(i?.body)));

describe('Staff Events', () => {
  it.each(['owner', 'admin'] as const)(
    '%s lists upcoming events with edit and cancel',
    async (role) => {
      mockFetch(base(role));
      renderApp('/admin/events');
      expect(await screen.findByText('HYROX Bootcamp')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Edit HYROX Bootcamp' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Cancel HYROX Bootcamp' })).toBeInTheDocument();
    },
  );

  it('the cancelled tab shows the reason and no actions', async () => {
    mockFetch(base('owner'));
    renderApp('/admin/events');
    await userEvent.click(await screen.findByRole('tab', { name: 'Cancelled' }));
    expect(await screen.findByText('Coach ill')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Edit/ })).not.toBeInTheDocument();
  });

  it('creates an event with a clientId and no photo', async () => {
    const f = mockFetch(
      base('admin', { 'POST /api/admin/events': () => ({ status: 201, body: { event: ev() } }) }),
    );
    renderApp('/admin/events');
    await userEvent.click(await screen.findByRole('button', { name: 'New event' }));
    const dialog = await screen.findByRole('dialog');
    await userEvent.type(within(dialog).getByRole('textbox', { name: 'Title' }), 'Mobility');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Create event' }));
    expect(await screen.findByText('Event saved')).toBeInTheDocument();
    const [sent] = body(f, 'POST', '/api/admin/events');
    expect(sent).toMatchObject({ title: 'Mobility', location: 'BOSS Fitness', startTime: '06:00' });
    expect(sent.clientId).toMatch(/^[0-9a-f-]{36}$/);
    expect(sent).not.toHaveProperty('mediaId');
  });

  it('edit sends only the changed fields and maps API errors', async () => {
    const f = mockFetch(
      base('owner', {
        'PATCH /api/admin/events/e1': () => ({
          status: 422,
          body: { error: { code: 'event_contact_info', message: 'x' } },
        }),
      }),
    );
    renderApp('/admin/events');
    await userEvent.click(await screen.findByRole('button', { name: 'Edit HYROX Bootcamp' }));
    const dialog = await screen.findByRole('dialog');
    const loc = within(dialog).getByRole('textbox', { name: 'Location' });
    await userEvent.clear(loc);
    await userEvent.type(loc, 'Main floor');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save changes' }));
    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'Remove phone numbers, emails and links.',
    );
    expect(body(f, 'PATCH', '/api/admin/events/e1')).toEqual([{ location: 'Main floor' }]);
  });

  it('cancel posts the optional reason', async () => {
    const f = mockFetch(
      base('owner', {
        'POST /api/admin/events/e1/cancel': () => ({
          body: { event: ev({ status: 'cancelled' }) },
        }),
      }),
    );
    renderApp('/admin/events');
    await userEvent.click(await screen.findByRole('button', { name: 'Cancel HYROX Bootcamp' }));
    const dialog = await screen.findByRole('dialog');
    await userEvent.type(within(dialog).getByRole('textbox'), 'Rain');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel event' }));
    await waitFor(() =>
      expect(body(f, 'POST', '/api/admin/events/e1/cancel')).toEqual([{ reason: 'Rain' }]),
    );
    expect(await screen.findByText('Event cancelled')).toBeInTheDocument();
  });

  it('trainers and members cannot open staff Events', async () => {
    mockFetch(base('owner', asRole('trainer')));
    const router = renderApp('/admin/events');
    await waitFor(() => expect(router.state.location.pathname).not.toBe('/admin/events'));
  });
});
