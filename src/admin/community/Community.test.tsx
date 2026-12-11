import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { makePost } from '../../test/feedFixtures';
import { asRole, mockFetch, renderApp } from '../../test/render';

afterEach(() => vi.unstubAllGlobals());

const adminPost = (over: Record<string, unknown> = {}) => ({
  ...makePost(),
  status: 'published',
  hiddenAt: null,
  deletedAt: null,
  removedAt: null,
  moderatedBy: null,
  openReports: 0,
  authorFeedRestrictedAt: null,
  ...over,
});
const adminComment = (over: Record<string, unknown> = {}) => ({
  id: 'c1',
  postId: 'p1',
  parentId: null,
  author: { id: 'u3', firstName: 'Meera', role: 'member' },
  body: 'Nice one',
  createdAt: new Date().toISOString(),
  mine: false,
  canDelete: true,
  replyCount: 1,
  status: 'published',
  openReports: 0,
  ...over,
});
const story = (over: Record<string, unknown> = {}) => ({
  id: 's1',
  media: makePost().media[0],
  caption: 'Challenge time',
  createdAt: new Date().toISOString(),
  expiresAt: new Date(Date.now() + 3600_000).toISOString(),
  isChallenge: true,
  mine: false,
  seen: false,
  author: { id: 'o1', firstName: 'Owner', role: 'owner' },
  status: 'published',
  pinned: true,
  openReports: 0,
  ...over,
});

type H = (url: string, init?: RequestInit) => { status?: number; body: unknown };
const base = (role: 'owner' | 'admin', extra: Record<string, H> = {}) => ({
  ...asRole(role),
  'GET /api/auth/csrf': () => ({ body: { csrfToken: 'x' } }),
  'GET /api/admin/reports/open-count': () => ({ body: { count: 0 } }),
  'GET /api/admin/community/posts?status=all': () => ({
    body: {
      posts: [adminPost(), adminPost({ id: 'p2', status: 'hidden', openReports: 2 })],
      nextCursor: null,
    },
  }),
  'GET /api/admin/community/stories': () => ({ body: { stories: [story()] } }),
  ...extra,
});
const sent = (f: ReturnType<typeof mockFetch>, method: string, path: string) =>
  f.mock.calls.filter(([u, i]) => String(u) === path && (i?.method ?? 'GET') === method);

describe('Admin Community', () => {
  it.each(['owner', 'admin'] as const)(
    '%s sees posts with status text and the stories panel',
    async (role) => {
      mockFetch(base(role));
      renderApp('/admin/community');
      expect(await screen.findAllByText('Kabir')).toHaveLength(2);
      expect(screen.getAllByText('Live').length).toBeGreaterThan(0);
      expect(screen.getAllByText('Hidden').length).toBeGreaterThan(0);
      expect(screen.getByText('2 open reports')).toBeInTheDocument();
      expect(await screen.findByText('Challenge time')).toBeInTheDocument();
      expect(screen.getByRole('link', { name: 'Community' })).toHaveAttribute(
        'href',
        '/admin/community',
      );
      expect(document.body.textContent).not.toMatch(/@|\+91|\b[6-9]\d{9}\b/);
    },
  );

  it('trainers and members cannot open it', async () => {
    mockFetch(asRole('trainer'));
    const router = renderApp('/admin/community');
    await waitFor(() => expect(router.state.location.pathname).toBe('/trainer/overview'));
  });

  it('tabs refetch by status; empty and error states', async () => {
    mockFetch(
      base('admin', {
        'GET /api/admin/community/posts?status=hidden': () => ({
          body: { posts: [], nextCursor: null },
        }),
        'GET /api/admin/community/posts?status=deleted': () => ({ status: 500, body: {} }),
        'GET /api/admin/community/stories': () => ({ body: { stories: [] } }),
      }),
    );
    const user = userEvent.setup();
    renderApp('/admin/community');
    await user.click(await screen.findByRole('tab', { name: 'Hidden' }));
    expect(await screen.findByText('No posts yet')).toBeInTheDocument();
    await user.click(screen.getByRole('tab', { name: 'Deleted' }));
    expect(await screen.findByText('Could not load Community.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument();
    expect(screen.getByText('No active stories.')).toBeInTheDocument();
  });

  it('Hide posts to the hide endpoint; Delete asks for confirmation first', async () => {
    const f = mockFetch(
      base('owner', {
        'POST /api/admin/posts/p1/hide': () => ({
          body: { post: adminPost({ status: 'hidden' }) },
        }),
        'DELETE /api/admin/posts/p1': () => ({ body: { post: adminPost({ status: 'deleted' }) } }),
      }),
    );
    const user = userEvent.setup();
    renderApp('/admin/community');
    const hide = (await screen.findAllByRole('button', { name: 'Hide, Kabir' }))[0]!;
    await user.click(hide);
    await waitFor(() => expect(sent(f, 'POST', '/api/admin/posts/p1/hide')).toHaveLength(1));

    await user.click(screen.getAllByRole('button', { name: 'Delete, Kabir' })[0]!);
    const dialog = await screen.findByRole('dialog', { name: 'Delete permanently?' });
    expect(within(dialog).getByRole('heading')).toHaveFocus();
    expect(sent(f, 'DELETE', '/api/admin/posts/p1')).toHaveLength(0);
    await user.click(within(dialog).getByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(sent(f, 'DELETE', '/api/admin/posts/p1')).toHaveLength(1));
  });

  it('a delete that fails with 409 shows the message in the sheet', async () => {
    mockFetch(
      base('owner', {
        'DELETE /api/admin/posts/p1': () => ({
          status: 409,
          body: { error: { code: 'content_deleted', message: 'x' } },
        }),
      }),
    );
    const user = userEvent.setup();
    renderApp('/admin/community');
    await user.click((await screen.findAllByRole('button', { name: 'Delete, Kabir' }))[0]!);
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'Delete' }));
    expect(await within(dialog).findByText('This was already deleted.')).toBeInTheDocument();
  });

  it('the challenge story can be hidden', async () => {
    const f = mockFetch(base('admin', { 'POST /api/admin/stories/s1/hide': () => ({ body: {} }) }));
    const user = userEvent.setup();
    renderApp('/admin/community');
    await user.click(await screen.findByRole('button', { name: 'Hide, Owner' }));
    await waitFor(() => expect(sent(f, 'POST', '/api/admin/stories/s1/hide')).toHaveLength(1));
  });
});

describe('Admin post detail', () => {
  const detail = (extra: Record<string, H> = {}) =>
    base('admin', {
      'GET /api/admin/posts/p1': () => ({ body: { post: adminPost({ status: 'hidden' }) } }),
      'GET /api/admin/posts/p1/comments': () => ({
        body: {
          comments: [
            adminComment(),
            adminComment({ id: 'c2', status: 'hidden', replyCount: 0, body: 'Rude' }),
          ],
          nextCursor: null,
        },
      }),
      ...extra,
    });

  it('shows the banner, comments in every status and replies on demand', async () => {
    mockFetch(
      detail({
        'GET /api/admin/posts/p1/comments?parentId=c1': () => ({
          body: {
            comments: [adminComment({ id: 'c3', parentId: 'c1', body: 'Thanks!', replyCount: 0 })],
            nextCursor: null,
          },
        }),
      }),
    );
    const user = userEvent.setup();
    renderApp('/admin/community/posts/p1');
    expect(await screen.findByText('This post is hidden from members.')).toBeInTheDocument();
    expect(await screen.findByText('Rude')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'View 1 reply' }));
    expect(await screen.findByText('Thanks!')).toBeInTheDocument();
  });

  it('hides a comment and pauses the author after confirmation', async () => {
    const f = mockFetch(
      detail({
        'POST /api/admin/comments/c1/hide': () => ({ body: {} }),
        'POST /api/admin/feed/u2/restrict': () => ({ body: null }),
      }),
    );
    const user = userEvent.setup();
    renderApp('/admin/community/posts/p1');
    await user.click(await screen.findByRole('button', { name: 'Hide, Meera' }));
    await waitFor(() => expect(sent(f, 'POST', '/api/admin/comments/c1/hide')).toHaveLength(1));

    await user.click(screen.getByRole('button', { name: 'Pause Community access' }));
    const dialog = await screen.findByRole('dialog', { name: "Pause Kabir's Community access?" });
    expect(sent(f, 'POST', '/api/admin/feed/u2/restrict')).toHaveLength(0);
    await user.click(within(dialog).getByRole('button', { name: 'Pause' }));
    await waitFor(() => expect(sent(f, 'POST', '/api/admin/feed/u2/restrict')).toHaveLength(1));
    expect(await screen.findByText('Community access paused.')).toBeInTheDocument();
  });

  it('shows Resume and the pause date instead of Pause when the author is paused', async () => {
    mockFetch(
      base('admin', {
        'GET /api/admin/posts/p1': () => ({
          body: { post: adminPost({ authorFeedRestrictedAt: '2026-12-01T10:00:00.000Z' }) },
        }),
        'GET /api/admin/posts/p1/comments': () => ({ body: { comments: [], nextCursor: null } }),
      }),
    );
    renderApp('/admin/community/posts/p1');
    expect(await screen.findByText(/Community paused since/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Resume Community' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Pause Community access' })).toBeNull();
  });

  it('shows not found for a missing post', async () => {
    mockFetch(
      base('admin', {
        'GET /api/admin/posts/zz': () => ({
          status: 404,
          body: { error: { code: 'post_not_found', message: 'x' } },
        }),
      }),
    );
    renderApp('/admin/community/posts/zz');
    expect(await screen.findByText('This post was not found.')).toBeInTheDocument();
  });
});

describe('Member details: Community', () => {
  it('Resume Community posts to the unrestrict endpoint', async () => {
    const member = {
      id: 'a1',
      firstName: 'Aarav',
      email: 'aarav@boss.local',
      phone: null,
      role: 'member',
      status: 'active',
      mustChangePassword: false,
      createdAt: '2026-12-10T00:00:00.000Z',
      memberDetails: {
        gender: 'male',
        dateOfBirth: '1995-05-05',
        womenOnlyVerified: false,
        buddyRestricted: false,
        buddyOptedIn: false,
        feedRestrictedAt: '2026-12-01T10:00:00.000Z',
      },
    };
    const f = mockFetch({
      ...asRole('admin'),
      'GET /api/auth/csrf': () => ({ body: { csrfToken: 'x' } }),
      'GET /api/admin/reports/open-count': () => ({ body: { count: 0 } }),
      'GET /api/users': () => ({ body: { users: [member] } }),
      'POST /api/admin/feed/a1/unrestrict': () => ({ body: null }),
    });
    const user = userEvent.setup();
    renderApp('/admin/users');
    await user.click(await screen.findByRole('button', { name: /Member details/ }));
    expect(await screen.findByText(/Community paused since .*1 Dec/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Pause Community access' })).toBeNull();
    await user.click(await screen.findByRole('button', { name: 'Resume Community' }));
    expect(await screen.findByText('Community access resumed.')).toBeInTheDocument();
    expect(sent(f, 'POST', '/api/admin/feed/a1/unrestrict')).toHaveLength(1);
  });
});
