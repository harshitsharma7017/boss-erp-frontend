import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { asRole, mockFetch, renderApp } from '../../../test/render';
import { PROFILE, candidate, match, me } from '../../../test/buddyFixtures';

afterEach(() => vi.unstubAllGlobals());

const base = (extra: Record<string, () => { status?: number; body: unknown }> = {}) => ({
  ...asRole('member'),
  'GET /api/auth/csrf': () => ({ body: { csrfToken: 'x' } }),
  'GET /api/buddy/me': () => ({ body: me({ profile: PROFILE }) }),
  'GET /api/buddy/invites': () => ({ body: { received: [], sent: [] } }),
  'GET /api/buddy/top-match': () => ({ body: { candidate: candidate(), remaining: 2 } }),
  ...extra,
});
const calls = (f: ReturnType<typeof mockFetch>, method: string, suffix: string) =>
  f.mock.calls.filter(([u, i]) => i?.method === method && String(u).endsWith(suffix));

describe('M3 TopMatchCard (B-02, B-10)', () => {
  it('shows first name, slot, goal, score and reasons only', async () => {
    mockFetch(base());
    renderApp('/member/buddy');
    const card = await screen.findByRole('article', { name: 'Your top match' });
    expect(within(card).getByRole('heading', { name: 'Kabir' })).toBeInTheDocument();
    expect(within(card).getByText(/^6:30\s?PM$/i)).toBeInTheDocument();
    expect(within(card).getByText('Muscle gain')).toBeInTheDocument();
    expect(within(card).getByText('90% match')).toBeInTheDocument();
    expect(within(card).getByText(/Same 6:30\s?PM slot/i)).toBeInTheDocument();
    expect(within(card).getByText('Same goal: muscle gain')).toBeInTheDocument();
    expect(within(card).getByText('Similar level')).toBeInTheDocument();
    expect(within(card).getByText('2 more members also fit your profile.')).toBeInTheDocument();
    expect(card.textContent).not.toMatch(/\+91|@|phone|email/i);
  });

  it('the app bar actions are named: blocked members and match preferences', async () => {
    mockFetch(base());
    renderApp('/member/buddy');
    expect(await screen.findByRole('link', { name: 'Match preferences' })).toHaveAttribute(
      'href',
      '/member/buddy/profile',
    );
    expect(screen.getByRole('link', { name: 'Blocked members' })).toHaveAttribute(
      'href',
      '/member/buddy/blocked',
    );
  });

  it('Skip posts the member id', async () => {
    const f = mockFetch(base({ 'POST /api/buddy/skip': () => ({ body: null }) }));
    const user = userEvent.setup();
    renderApp('/member/buddy');
    await user.click(await screen.findByRole('button', { name: 'Skip' }));
    await waitFor(() => expect(calls(f, 'POST', '/buddy/skip')).toHaveLength(1));
    expect(JSON.parse(String(calls(f, 'POST', '/buddy/skip')[0]![1]!.body))).toEqual({
      memberId: 'k1',
    });
  });

  it('Send invite posts and confirms in a styled status message', async () => {
    const f = mockFetch(
      base({
        'POST /api/buddy/invites': () => ({
          status: 201,
          body: { invite: { ...candidate(), id: 'i1' } },
        }),
      }),
    );
    const user = userEvent.setup();
    renderApp('/member/buddy');
    await user.click(await screen.findByRole('button', { name: 'Send invite' }));
    await waitFor(() => expect(calls(f, 'POST', '/buddy/invites')).toHaveLength(1));
    const region = await screen.findByRole('status');
    expect(region).toHaveTextContent('Invite sent to Kabir.');
    // Not bare text: a tinted notice with an icon.
    expect(region.querySelector('svg')).not.toBeNull();
    expect(region.tagName).toBe('P');
    expect(region.className).toMatch(/notice/);
  });

  it('a reverse invite becomes a match and opens it', async () => {
    mockFetch(
      base({
        'POST /api/buddy/invites': () => ({
          status: 201,
          body: { match: match(), autoMatched: true },
        }),
      }),
    );
    const user = userEvent.setup();
    const router = renderApp('/member/buddy');
    await user.click(await screen.findByRole('button', { name: 'Send invite' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/member/buddy/matches/m1'));
  });

  it('maps candidate_unavailable and invite_limit to messages, not toasts', async () => {
    let code = 'candidate_unavailable';
    mockFetch(
      base({
        'POST /api/buddy/invites': () => ({
          status: 409,
          body: { error: { code, message: 'x' } },
        }),
      }),
    );
    const user = userEvent.setup();
    renderApp('/member/buddy');
    await user.click(await screen.findByRole('button', { name: 'Send invite' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('That member is not available.');
    code = 'invite_limit';
    await user.click(screen.getByRole('button', { name: 'Send invite' }));
    expect(await screen.findByText(/reached today's invite limit/)).toBeInTheDocument();
  });

  it('shows the empty state when there is no match', async () => {
    mockFetch(
      base({ 'GET /api/buddy/top-match': () => ({ body: { candidate: null, remaining: 0 } }) }),
    );
    renderApp('/member/buddy');
    expect(
      await screen.findByText(
        'No match right now. Check back later, or try a different usual time.',
      ),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Send invite' })).not.toBeInTheDocument();
    // Primary action leads to the preferences; no Invites link while nothing is pending.
    expect(screen.getByRole('link', { name: 'Change usual time' })).toHaveAttribute(
      'href',
      '/member/buddy/profile',
    );
    expect(screen.queryByRole('link', { name: 'View invites' })).not.toBeInTheDocument();
  });

  it('the empty state links to Invites when invites are pending', async () => {
    mockFetch(
      base({
        'GET /api/buddy/top-match': () => ({ body: { candidate: null, remaining: 0 } }),
        'GET /api/buddy/invites': () => ({
          body: { received: [], sent: [{ ...candidate(), id: 'i1' }] },
        }),
      }),
    );
    renderApp('/member/buddy');
    expect(await screen.findByRole('link', { name: 'View invites' })).toHaveAttribute(
      'href',
      '/member/buddy/invites',
    );
  });

  it('shows an error with Retry', async () => {
    mockFetch(base({ 'GET /api/buddy/top-match': () => ({ status: 500, body: {} }) }));
    renderApp('/member/buddy');
    expect(await screen.findByText('Could not load Gym Buddy.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument();
  });

  it('disables the actions offline', async () => {
    mockFetch(base());
    const spy = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    renderApp('/member/buddy');
    expect(await screen.findByRole('button', { name: 'Send invite' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Skip' })).toBeDisabled();
    expect(screen.getByText('Needs a connection')).toBeInTheDocument();
    spy.mockRestore();
  });
});
