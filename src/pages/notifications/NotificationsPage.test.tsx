import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { asRole, mockFetch, renderApp } from '../../test/render';

afterEach(() => vi.unstubAllGlobals());

const item = (id: string, type: string, payload: object, readAt: string | null = null) => ({
  id,
  type,
  payload,
  readAt,
  createdAt: '2026-12-10T05:00:00.000Z',
});

const list = (items: object[], unreadCount: number, nextCursor: string | null = null) => ({
  'GET /api/notifications?limit=20': () => ({ body: { items, nextCursor, unreadCount } }),
});

const shift = item('1', 'shift_changed', {
  cause: 'roster_edit',
  date: '2026-12-14',
  shiftCode: 'MORNING',
  segments: [{ start: '06:00', end: '12:00' }],
});
const approved = item('2', 'request_approved', {
  requestId: 'r',
  requestType: 'swap',
  date: '2026-12-15',
  note: 'Enjoy',
});
const declined = item(
  '3',
  'request_declined',
  { requestId: 'q', requestType: 'day_off', date: '2026-12-16', note: null },
  '2026-12-10T06:00:00.000Z',
);

describe('T5 notifications', () => {
  it('renders each type from i18n and marks the unread ones', async () => {
    mockFetch({ ...asRole('trainer'), ...list([shift, approved, declined], 2) });
    renderApp('/trainer/notifications');
    expect(await screen.findByText(/changed to Morning 06:00–12:00/)).toBeInTheDocument();
    expect(
      screen.getByText(/swap shift request for .* was approved\. Note: Enjoy/),
    ).toBeInTheDocument();
    expect(screen.getByText(/day off request for .* was declined\./)).toBeInTheDocument();
    expect(screen.getAllByText('Unread')).toHaveLength(2);
  });

  it('marks an item read when opened', async () => {
    const fetchMock = mockFetch({
      ...asRole('trainer'),
      ...list([shift], 1),
      'POST /api/notifications/1/read': () => ({ body: { unreadCount: 0 } }),
      'GET /api/auth/csrf': () => ({ body: { csrfToken: 'x' } }),
    });
    renderApp('/trainer/notifications');
    await userEvent.click(await screen.findByRole('button', { name: /changed to Morning/ }));
    await waitFor(() =>
      expect(
        fetchMock.mock.calls.some(
          ([u, i]) => String(u).endsWith('/notifications/1/read') && i?.method === 'POST',
        ),
      ).toBe(true),
    );
  });

  it('marks all read and works for members too', async () => {
    const fetchMock = mockFetch({
      ...asRole('member'),
      ...list([shift, approved], 2),
      'POST /api/notifications/read-all': () => ({ body: { unreadCount: 0 } }),
      'GET /api/auth/csrf': () => ({ body: { csrfToken: 'x' } }),
    });
    renderApp('/member/notifications');
    await userEvent.click(await screen.findByRole('button', { name: 'Mark all read' }));
    await waitFor(() =>
      expect(
        fetchMock.mock.calls.some(([u]) => String(u).endsWith('/notifications/read-all')),
      ).toBe(true),
    );
  });

  it('shows the empty state', async () => {
    mockFetch({ ...asRole('trainer'), ...list([], 0) });
    renderApp('/trainer/notifications');
    expect(await screen.findByText('No notifications yet.')).toBeInTheDocument();
  });

  describe('Community', () => {
    const comment = item('4', 'comment_on_post', {
      postId: 'p9',
      commentId: 'c9',
      memberId: 'u2',
      firstName: 'Kabir',
      kind: 'comment',
    });
    const reply = item('5', 'comment_on_post', {
      postId: 'p9',
      commentId: 'c8',
      memberId: 'u3',
      firstName: 'Diya',
      kind: 'reply',
    });
    const removed = item('6', 'content_moderated', {
      targetType: 'story',
      targetId: 's1',
      postId: null,
      action: 'hidden',
    });

    it('renders comment, reply and moderation texts under the Community label', async () => {
      mockFetch({ ...asRole('member'), ...list([comment, reply, removed], 3) });
      renderApp('/member/notifications');
      expect(await screen.findByText(/Kabir commented on your post/)).toBeInTheDocument();
      expect(screen.getByText(/Diya replied to your comment/)).toBeInTheDocument();
      expect(
        screen.getByText(/Your story was removed for breaking the community guidelines/),
      ).toBeInTheDocument();
      expect(
        screen.getByRole('button', { name: /^Community ?Kabir commented/ }),
      ).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /^Community ?Your story/ })).toBeInTheDocument();
    });

    it('opens the post with the comments sheet from a comment notification', async () => {
      mockFetch({
        ...asRole('member'),
        ...list([comment], 1),
        'POST /api/notifications/4/read': () => ({ body: { unreadCount: 0 } }),
        'GET /api/auth/csrf': () => ({ body: { csrfToken: 'x' } }),
      });
      const router = renderApp('/member/notifications');
      await userEvent.click(await screen.findByRole('button', { name: /Kabir commented/ }));
      await waitFor(() =>
        expect(router.state.location.pathname + router.state.location.search).toBe(
          '/member/feed/posts/p9?comments=1&focus=c9',
        ),
      );
    });

    it('does not navigate from a moderation notice', async () => {
      mockFetch({
        ...asRole('member'),
        ...list([removed], 1),
        'POST /api/notifications/6/read': () => ({ body: { unreadCount: 0 } }),
        'GET /api/auth/csrf': () => ({ body: { csrfToken: 'x' } }),
      });
      const router = renderApp('/member/notifications');
      await userEvent.click(await screen.findByRole('button', { name: /story was removed/ }));
      expect(router.state.location.pathname).toBe('/member/notifications');
    });
  });
});

describe('Renewal reminders (FIN-13)', () => {
  const reminder = (id: string, stage: string, endDate: string, readAt: string | null = null) =>
    item(
      id,
      'renewal_reminder',
      { membershipId: 'ms1', stage, endDate, planName: '3 months' },
      readAt,
    );
  const stages = [
    reminder('11', 'd7', '2026-12-25'),
    reminder('12', 'd3', '2026-12-25'),
    reminder('13', 'd0', '2026-12-25'),
    reminder('14', 'overdue', '2026-12-25'),
  ];

  it('renders each stage from i18n under the Membership label, with the plan and end date and no amounts', async () => {
    mockFetch({ ...asRole('member'), ...list(stages, 4) });
    renderApp('/member/notifications');
    expect(
      await screen.findByText(
        'Your 3 months membership ends in 7 days, on Fri 25 Dec. Renew at the front desk.',
      ),
    ).toBeInTheDocument();
    expect(screen.getByText(/ends in 3 days, on Fri 25 Dec/)).toBeInTheDocument();
    expect(
      screen.getByText(
        'Your 3 months membership ends today (Fri 25 Dec). Renew at the front desk.',
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Your 3 months membership ended on Fri 25 Dec. Renew at the front desk.'),
    ).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: /^Membership ?Your 3 months/ })).toHaveLength(4);
    expect(document.body.textContent).not.toMatch(/₹|Gym Buddy/);
    expect(screen.getAllByText('Unread')).toHaveLength(4);
  });

  it('opens the Membership page and marks the reminder read', async () => {
    const f = mockFetch({
      ...asRole('member'),
      ...list([stages[0]!], 1),
      'POST /api/notifications/11/read': () => ({ body: { unreadCount: 0 } }),
      'GET /api/auth/csrf': () => ({ body: { csrfToken: 'x' } }),
      'GET /api/members/me/membership': () => ({
        body: { current: null, upcoming: null, history: [], trainer: null, batchLabel: null },
      }),
      'GET /api/members/me/payments': () => ({ body: { payments: [] } }),
    });
    const router = renderApp('/member/notifications');
    await userEvent.click(await screen.findByRole('button', { name: /ends in 7 days/ }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/member/membership'));
    expect(
      f.mock.calls.some(
        ([u, i]) => String(u).endsWith('/notifications/11/read') && i?.method === 'POST',
      ),
    ).toBe(true);
  });
});

describe('XP and absence alerts (RB-29, RB-33)', () => {
  it('renders level-up and absence alerts from i18n, with the first name only for a trainer', async () => {
    mockFetch({
      ...asRole('member'),
      ...list(
        [
          item('21', 'level_up', { level: 7 }),
          item('24', 'badge_earned', { badgeId: 'down_2kg' }),
          item('22', 'absence_member', { daysAway: 3, lastVisit: '2026-12-15' }),
          item('23', 'absence_client', {
            daysAway: 4,
            lastVisit: '2026-12-14',
            memberId: 'm1',
            firstName: 'Kabir',
          }),
        ],
        4,
      ),
    });
    const router = renderApp('/member/notifications');
    expect(await screen.findByText('You reached Level 7. Keep it up!')).toBeInTheDocument();
    expect(screen.getByText('You earned a badge: 2 kg down')).toBeInTheDocument();
    expect(
      screen.getByText('We missed you: 3 days since your last visit. See you today?'),
    ).toBeInTheDocument();
    expect(screen.getByText('Kabir has not checked in for 4 days.')).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/notifications\.|\+91/);
    // A badge opens Progress; it is not labelled as a Gym Buddy item.
    const badge = screen.getByText('You earned a badge: 2 kg down').closest('button')!;
    expect(badge).not.toHaveTextContent('Gym Buddy');
    await userEvent.setup().click(badge);
    await waitFor(() => expect(router.state.location.pathname).toBe('/member/progress'));
  });
});
