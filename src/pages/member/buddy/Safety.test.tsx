import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { asRole, mockFetch, renderApp } from '../../../test/render';
import { PROFILE, booking, candidate, invite, match, me } from '../../../test/buddyFixtures';

afterEach(() => vi.unstubAllGlobals());

type H = (url: string, init?: RequestInit) => { status?: number; body: unknown };
const base = (extra: Record<string, H> = {}) => ({
  ...asRole('member'),
  'GET /api/auth/csrf': () => ({ body: { csrfToken: 'x' } }),
  'GET /api/buddy/me': () => ({ body: me({ profile: PROFILE }) }),
  'GET /api/buddy/top-match': () => ({ body: { candidate: candidate(), remaining: 0 } }),
  'GET /api/buddy/invites': () => ({ body: { received: [invite()], sent: [] } }),
  'GET /api/buddy/matches': () => ({ body: { matches: [match()] } }),
  'GET /api/buddy/bookings?scope=upcoming': () => ({ body: { bookings: [booking()] } }),
  ...extra,
});
const sent = (f: ReturnType<typeof mockFetch>, method: string, path: string) =>
  f.mock.calls
    .filter(([u, i]) => String(u) === path && i?.method === method)
    .map(([, i]) => (i?.body ? JSON.parse(String(i.body)) : undefined));
const gets = (f: ReturnType<typeof mockFetch>, path: string) =>
  f.mock.calls.filter(([u, i]) => String(u) === path && (i?.method ?? 'GET') === 'GET').length;

describe('M7 report and block', () => {
  it('reports with the block on by default, refreshes Discover and tells the member', async () => {
    const f = mockFetch(
      base({
        'POST /api/reports': () => ({ status: 201, body: { reportId: 'r1', blocked: true } }),
      }),
    );
    const user = userEvent.setup();
    renderApp('/member/buddy');
    await user.click(await screen.findByRole('button', { name: 'Report or block Kabir' }));
    const dialog = await screen.findByRole('dialog', { name: 'Report or block Kabir' });
    const submit = within(dialog).getByRole('button', { name: 'Send report' });
    expect(submit).toBeDisabled();
    expect(within(dialog).getAllByRole('radio')).toHaveLength(6);
    expect(within(dialog).getByRole('checkbox', { name: 'Also block Kabir' })).toBeChecked();
    await user.click(within(dialog).getByRole('radio', { name: 'Harassment' }));
    await user.type(within(dialog).getByLabelText('Add a note (optional)'), 'Rude to me');
    const before = gets(f, '/api/buddy/top-match');
    await user.click(submit);
    expect(await screen.findByText('Report sent and Kabir blocked.')).toBeInTheDocument();
    expect(sent(f, 'POST', '/api/reports')[0]).toEqual({
      targetType: 'member',
      targetId: 'k1',
      reason: 'harassment',
      context: 'top_match',
      alsoBlock: true,
      note: 'Rude to me',
    });
    await waitFor(() => expect(gets(f, '/api/buddy/top-match')).toBeGreaterThan(before));
  });

  it('unchecking Also block files only the report', async () => {
    const f = mockFetch(
      base({
        'POST /api/reports': () => ({ status: 201, body: { reportId: 'r1', blocked: false } }),
      }),
    );
    const user = userEvent.setup();
    renderApp('/member/buddy');
    await user.click(await screen.findByRole('button', { name: 'Report or block Kabir' }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('radio', { name: 'Spam' }));
    await user.click(within(dialog).getByRole('checkbox', { name: 'Also block Kabir' }));
    await user.click(within(dialog).getByRole('button', { name: 'Send report' }));
    expect(
      await screen.findByText('Report sent. The gym team will review it.'),
    ).toBeInTheDocument();
    expect(sent(f, 'POST', '/api/reports')[0]).toMatchObject({ alsoBlock: false, reason: 'spam' });
  });

  it('shows the contact-info error and stays open', async () => {
    mockFetch(
      base({
        'POST /api/reports': () => ({
          status: 400,
          body: { error: { code: 'note_contact_info', message: 'x' } },
        }),
      }),
    );
    const user = userEvent.setup();
    renderApp('/member/buddy');
    await user.click(await screen.findByRole('button', { name: 'Report or block Kabir' }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('radio', { name: 'Something else' }));
    await user.click(within(dialog).getByRole('button', { name: 'Send report' }));
    expect(
      await within(dialog).findByText('Remove phone numbers, emails and links from your note.'),
    ).toBeInTheDocument();
  });

  it('Block only asks first, then blocks', async () => {
    const f = mockFetch(base({ 'POST /api/blocks': () => ({ status: 201, body: { block: {} } }) }));
    const user = userEvent.setup();
    renderApp('/member/buddy/matches/m1');
    await user.click(await screen.findByRole('button', { name: 'Report or block Kabir' }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'Block only' }));
    expect(within(dialog).getByRole('heading', { name: 'Block Kabir?' })).toBeInTheDocument();
    expect(sent(f, 'POST', '/api/blocks')).toHaveLength(0);
    await user.click(within(dialog).getByRole('button', { name: 'Block' }));
    expect(await screen.findByText('Kabir blocked.')).toBeInTheDocument();
    expect(sent(f, 'POST', '/api/blocks')[0]).toEqual({ userId: 'k1' });
  });

  it('is offered on invites and sessions with the right context', async () => {
    const f = mockFetch(
      base({
        'POST /api/reports': () => ({ status: 201, body: { reportId: 'r1', blocked: true } }),
      }),
    );
    const user = userEvent.setup();
    renderApp('/member/buddy/invites');
    await user.click(await screen.findByRole('button', { name: 'Report or block Kabir' }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('radio', { name: 'Fake profile' }));
    await user.click(within(dialog).getByRole('button', { name: 'Send report' }));
    await waitFor(() =>
      expect(sent(f, 'POST', '/api/reports')[0]).toMatchObject({ context: 'invite' }),
    );
  });

  it('is offered on a session card', async () => {
    mockFetch(base());
    renderApp('/member/book');
    expect(
      await screen.findByRole('button', { name: 'Report or block Kabir' }),
    ).toBeInTheDocument();
  });
});

describe('blocked members', () => {
  const blocks = {
    blocks: [
      {
        user: { id: 'k1', firstName: 'Kabir', role: 'member' },
        createdAt: '2026-12-10T06:00:00.000Z',
      },
    ],
  };

  it('lists blocked members and unblocks one', async () => {
    const f = mockFetch(
      base({
        'GET /api/blocks': () => ({ body: blocks }),
        'DELETE /api/blocks/k1': () => ({ body: null }),
      }),
    );
    const user = userEvent.setup();
    renderApp('/member/buddy/blocked');
    expect(await screen.findByRole('heading', { name: 'Kabir' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Unblock Kabir' }));
    expect(await screen.findByText('Kabir unblocked.')).toBeInTheDocument();
    expect(sent(f, 'DELETE', '/api/blocks/k1')).toHaveLength(1);
  });

  it('empty and error states', async () => {
    mockFetch(base({ 'GET /api/blocks': () => ({ body: { blocks: [] } }) }));
    renderApp('/member/buddy/blocked');
    expect(await screen.findByText('You have not blocked anyone.')).toBeInTheDocument();
  });

  it('shows Retry when loading fails', async () => {
    mockFetch(base({ 'GET /api/blocks': () => ({ status: 500, body: {} }) }));
    renderApp('/member/buddy/blocked');
    expect(await screen.findByText('Could not load blocked members.')).toBeInTheDocument();
  });
});
