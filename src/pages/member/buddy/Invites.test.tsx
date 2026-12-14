import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { asRole, mockFetch, renderApp } from '../../../test/render';
import { PROFILE, invite, match, me } from '../../../test/buddyFixtures';

afterEach(() => vi.unstubAllGlobals());

type H = () => { status?: number; body: unknown };
const base = (extra: Record<string, H> = {}) => ({
  ...asRole('member'),
  'GET /api/auth/csrf': () => ({ body: { csrfToken: 'x' } }),
  'GET /api/buddy/me': () => ({ body: me({ profile: PROFILE }) }),
  'GET /api/buddy/invites': () => ({
    body: { received: [invite()], sent: [invite({ id: 'i2', direction: 'sent' })] },
  }),
  'GET /api/buddy/matches': () => ({ body: { matches: [] } }),
  ...extra,
});
const posts = (f: ReturnType<typeof mockFetch>) =>
  f.mock.calls.filter(([, i]) => i?.method === 'POST').map(([u]) => String(u));

describe('M4 invites (B-03, B-04)', () => {
  it('lists received and sent invites with reasons and a badge on the tab', async () => {
    mockFetch(base());
    renderApp('/member/buddy/invites');
    expect(await screen.findByText('Kabir wants to train with you')).toBeInTheDocument();
    expect(screen.getByText('Invite to Kabir')).toBeInTheDocument();
    expect(screen.getAllByText('Same goal: muscle gain')).toHaveLength(2);
    const tab = screen.getByRole('tab', { name: /Invites/ });
    expect(tab).toHaveTextContent('1');
    expect(screen.getByRole('button', { name: 'Withdraw' })).toBeInTheDocument();
  });

  it('accept opens the match with the hero', async () => {
    const f = mockFetch(
      base({ 'POST /api/buddy/invites/i1/accept': () => ({ body: { match: match() } }) }),
    );
    const user = userEvent.setup();
    const router = renderApp('/member/buddy/invites');
    await user.click(await screen.findByRole('button', { name: 'Accept' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/member/buddy/matches/m1'));
    expect(posts(f)).toContain('/api/buddy/invites/i1/accept');
  });

  it('decline and withdraw call their endpoints', async () => {
    const f = mockFetch(
      base({
        'POST /api/buddy/invites/i1/decline': () => ({ body: null }),
        'POST /api/buddy/invites/i2/cancel': () => ({ body: null }),
      }),
    );
    const user = userEvent.setup();
    renderApp('/member/buddy/invites');
    await user.click(await screen.findByRole('button', { name: 'Decline' }));
    await waitFor(() => expect(posts(f)).toContain('/api/buddy/invites/i1/decline'));
    await user.click(screen.getByRole('button', { name: 'Withdraw' }));
    await waitFor(() => expect(posts(f)).toContain('/api/buddy/invites/i2/cancel'));
  });

  it('shows invite_not_pending as a message on the card', async () => {
    mockFetch(
      base({
        'POST /api/buddy/invites/i1/accept': () => ({
          status: 409,
          body: { error: { code: 'invite_not_pending', message: 'x' } },
        }),
      }),
    );
    const user = userEvent.setup();
    renderApp('/member/buddy/invites');
    await user.click(await screen.findByRole('button', { name: 'Accept' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('That invite is no longer pending.');
  });

  it('shows empty states and an error with Retry', async () => {
    mockFetch(base({ 'GET /api/buddy/invites': () => ({ body: { received: [], sent: [] } }) }));
    renderApp('/member/buddy/invites');
    expect(await screen.findByText('No invites waiting.')).toBeInTheDocument();
    expect(screen.getByText('You have not sent any invites.')).toBeInTheDocument();
  });

  it('shows a load error', async () => {
    mockFetch(base({ 'GET /api/buddy/invites': () => ({ status: 500, body: {} }) }));
    renderApp('/member/buddy/invites');
    expect(await screen.findByRole('button', { name: 'Retry' })).toBeInTheDocument();
  });
});

describe('M5 matches, detail and celebration (B-04)', () => {
  it('lists matches and shows the empty state', async () => {
    mockFetch(base({ 'GET /api/buddy/matches': () => ({ body: { matches: [match()] } }) }));
    renderApp('/member/buddy/matches');
    expect(await screen.findByRole('heading', { name: 'Kabir' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'View match' })).toHaveAttribute(
      'href',
      '/member/buddy/matches/m1',
    );
  });

  it('shows the empty matches state', async () => {
    mockFetch(base());
    renderApp('/member/buddy/matches');
    expect(
      await screen.findByText('No matches yet. Send an invite from Discover.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Find a buddy' })).toHaveAttribute(
      'href',
      '/member/buddy',
    );
  });

  it('detail reveals level, workout type and note, and marks a new match seen', async () => {
    const f = mockFetch(
      base({
        'GET /api/buddy/matches': () => ({ body: { matches: [match({ celebrate: true })] } }),
        'POST /api/buddy/matches/m1/seen': () => ({ body: null }),
      }),
    );
    renderApp('/member/buddy/matches/m1');
    expect(await screen.findByRole('heading', { name: "It's a match" })).toBeInTheDocument();
    expect(screen.getByText('Intermediate')).toBeInTheDocument();
    expect(screen.getByText('Weights')).toBeInTheDocument();
    expect(screen.getByText('Powerlifting basics')).toBeInTheDocument();
    await waitFor(() => expect(posts(f)).toContain('/api/buddy/matches/m1/seen'));
  });

  it('detail for an unknown match shows a not-found state', async () => {
    mockFetch(base());
    renderApp('/member/buddy/matches/zzz');
    expect(await screen.findByText('This match is no longer available.')).toBeInTheDocument();
  });

  it('the inviter sees the "It\'s a match" dialog; closing marks it seen', async () => {
    const f = mockFetch(
      base({
        'GET /api/buddy/matches': () => ({ body: { matches: [match({ celebrate: true })] } }),
        'GET /api/buddy/top-match': () => ({ body: { candidate: null, remaining: 0 } }),
        'POST /api/buddy/matches/m1/seen': () => ({ body: null }),
      }),
    );
    const user = userEvent.setup();
    renderApp('/member/buddy');
    const dialog = await screen.findByRole('dialog', { name: "It's a match" });
    expect(within(dialog).getByText('You and Kabir can now train together.')).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Continue' }));
    await waitFor(() => expect(posts(f)).toContain('/api/buddy/matches/m1/seen'));
    await waitFor(() => expect(screen.queryByRole('dialog', { name: "It's a match" })).toBeNull());
  });
});

describe('notifications for Gym Buddy', () => {
  it('renders invite and match items with a group label and deep links', async () => {
    mockFetch({
      ...base(),
      'GET /api/notifications?limit=20': () => ({
        body: {
          unreadCount: 2,
          nextCursor: null,
          items: [
            {
              id: 'n1',
              type: 'buddy_invite',
              readAt: null,
              createdAt: '2026-12-11T05:00:00.000Z',
              payload: { inviteId: 'i1', memberId: 'k1', firstName: 'Kabir' },
            },
            {
              id: 'n2',
              type: 'buddy_match',
              readAt: null,
              createdAt: '2026-12-11T06:00:00.000Z',
              payload: { matchId: 'm1', memberId: 'k1', firstName: 'Kabir' },
            },
          ],
        },
      }),
      'POST /api/notifications/n1/read': () => ({ body: {} }),
    });
    const user = userEvent.setup();
    const router = renderApp('/member/notifications');
    expect(await screen.findByText('Kabir invited you to train together.')).toBeInTheDocument();
    expect(screen.getByText('You and Kabir are a match.')).toBeInTheDocument();
    expect(screen.getAllByText('Gym Buddy')).not.toHaveLength(0);
    await user.click(screen.getByText('Kabir invited you to train together.'));
    await waitFor(() => expect(router.state.location.pathname).toBe('/member/buddy/invites'));
  });
});
