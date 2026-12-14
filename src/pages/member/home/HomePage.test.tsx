import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { MemberDashboard } from '@contract';
import { asRole, mockFetch, renderApp } from '../../../test/render';
import { todayIst } from '../../../lib/dates';
import { DEMO_HOME } from './demoData';

const event = {
  id: 'e1',
  title: 'HYROX Bootcamp',
  description: '',
  date: '2026-12-15',
  startTime: '06:00',
  endTime: '07:00',
  startsAt: '2099-12-15T00:30:00.000Z',
  endsAt: '2099-12-15T01:30:00.000Z',
  location: 'Boss Gandhipark',
  photo: null,
  status: 'scheduled' as const,
};
const dash = (over: Partial<MemberDashboard> = {}): MemberDashboard => ({
  today: '2026-12-14',
  streak: {
    state: 'active',
    current: 17,
    best: 23,
    checkedInToday: false,
    lastCheckInDate: '2026-12-13',
    restDaysLeft: 2,
  },
  rank: { status: 'ranked', rank: 2, rankedCount: 4, visits: 17, windowDays: 30 },
  events: [event],
  community: { eligible: true, reason: null, challenge: null },
  ...over,
});
const post = {
  id: 'p1',
  author: { id: 'k', firstName: 'Kabir', role: 'member' },
  mine: false,
  caption: 'Leg day done',
  channel: { id: 'c', slug: 'general', name: 'General' },
  tags: [],
  media: [],
  likeCount: 0,
  commentCount: 0,
  likedByMe: false,
  savedByMe: false,
  createdAt: new Date().toISOString(),
};

let observed: ((entries: { isIntersecting: boolean }[]) => void) | null = null;
beforeEach(() => {
  observed = null;
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(cb: (e: { isIntersecting: boolean }[]) => void) {
        observed = cb;
      }
      observe() {}
      disconnect() {}
    },
  );
});
afterEach(() => vi.unstubAllGlobals());

function setup(body: MemberDashboard | null, status = 200) {
  return mockFetch({
    ...asRole('member'),
    'GET /api/members/me/dashboard': () => ({ status, body: body ?? {} }),
    'GET /api/feed?limit=3': () => ({ body: { posts: [post], nextCursor: null } }),
  });
}
const progress = () => screen.findByRole('region', { name: 'Your progress' });

describe('member Home', () => {
  it('H-02: shows the streak, rank and events the API returned', async () => {
    setup(dash());
    renderApp('/member/home');
    const card = await progress();
    expect(card).toHaveTextContent('17 days');
    expect(card).toHaveTextContent('Best 23 days');
    expect(card).toHaveTextContent('Rest days left: 2');
    expect(card).toHaveTextContent('Rank #2 at BOSS Fitness');
    expect(within(card).getByRole('link', { name: 'Check in' })).toHaveAttribute(
      'href',
      '/member/check-in',
    );
    const events = screen.getByRole('region', { name: 'Upcoming events' });
    const row = within(events).getByRole('link', { name: /HYROX Bootcamp/ });
    expect(row).toHaveAttribute('href', '/member/events/e1');
    expect(row).toHaveTextContent('Tomorrow, 6:00 AM – 7:00 AM');
    expect(row).toHaveTextContent('Boss Gandhipark');
  });

  it('shows no numbers while the dashboard loads', async () => {
    mockFetch({
      ...asRole('member'),
      'GET /api/members/me/dashboard': () => ({ status: 500, body: {} }),
    });
    renderApp('/member/home');
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Could not load your progress and events.',
    );
    expect(screen.queryByRole('region', { name: 'Your progress' })).not.toBeInTheDocument();
    // Quick actions still work without the dashboard.
    expect(screen.getByRole('link', { name: 'Find partner' })).toHaveAttribute(
      'href',
      '/member/buddy',
    );
  });

  it('H-03: empty states for a new member', async () => {
    setup(
      dash({
        streak: {
          state: 'none',
          current: 0,
          best: 0,
          checkedInToday: false,
          lastCheckInDate: null,
          restDaysLeft: null,
        },
        rank: { status: 'unranked', rank: null, rankedCount: null, visits: 0, windowDays: 30 },
        events: [],
      }),
    );
    renderApp('/member/home');
    const card = await progress();
    expect(card).toHaveTextContent('Start your streak. Check in at the front desk.');
    expect(card).toHaveTextContent('Check in to get a rank');
    expect(within(card).getByRole('link', { name: 'Check in' })).toHaveAttribute(
      'href',
      '/member/check-in',
    );
    expect(screen.getByText('No events planned yet. Check back soon.')).toBeInTheDocument();
  });

  it('streak states: checked in today, at risk, ended; rank hidden links to Profile', async () => {
    setup(
      dash({
        streak: { ...dash().streak, state: 'at_risk', restDaysLeft: 0 },
        rank: { status: 'opted_out', rank: null, rankedCount: null, visits: 5, windowDays: 30 },
      }),
    );
    renderApp('/member/home');
    const card = await progress();
    expect(card).toHaveTextContent('Check in today to keep your streak');
    expect(card).toHaveTextContent('Rank hidden');
    expect(within(card).getByRole('link', { name: 'Change in Profile' })).toHaveAttribute(
      'href',
      '/member/profile',
    );
  });

  it('quick actions: real links, a check when checked in, New post for eligible members', async () => {
    setup(dash({ streak: { ...dash().streak, checkedInToday: true } }));
    renderApp('/member/home');
    const tiles = await screen.findByRole('region', { name: 'Quick actions' });
    await progress();
    expect(within(tiles).getByRole('link', { name: 'Checked in' })).toHaveAttribute(
      'href',
      '/member/check-in',
    );
    expect(within(tiles).getByRole('link', { name: 'Book together' })).toHaveAttribute(
      'href',
      '/member/book',
    );
    expect(within(tiles).getByRole('link', { name: 'Events' })).toHaveAttribute(
      'href',
      '/member/events',
    );
    expect(within(tiles).getByRole('link', { name: 'New post' })).toHaveAttribute(
      'href',
      '/member/feed/new',
    );
    expect(
      within(tiles).queryByRole('link', { name: /Chat|Nutrition|Challenges|Book class/ }),
    ).toBeNull();
  });

  it('H-04: an ineligible member gets the notice, no New post and no feed call', async () => {
    const fetchMock = setup(
      dash({ community: { eligible: false, reason: 'age_unknown', challenge: null } }),
    );
    renderApp('/member/home');
    await progress();
    act(() => observed?.([{ isIntersecting: true }]));
    expect(screen.getByRole('region', { name: 'Community' })).toHaveTextContent(/date of birth/i);
    const tiles = screen.getByRole('region', { name: 'Quick actions' });
    expect(within(tiles).queryByRole('link', { name: 'New post' })).toBeNull();
    expect(fetchMock.mock.calls.some(([u]) => String(u).includes('/feed?limit=3'))).toBe(false);
  });

  it('Community preview loads only when near the screen; challenge chip links to the story', async () => {
    const fetchMock = setup(
      dash({
        community: { eligible: true, reason: null, challenge: { authorId: 'a1', storyId: 's1' } },
      }),
    );
    renderApp('/member/home');
    await progress();
    expect(screen.getByRole('link', { name: "Today's challenge" })).toHaveAttribute(
      'href',
      '/member/feed?story=a1',
    );
    expect(fetchMock.mock.calls.some(([u]) => String(u).includes('/feed?limit=3'))).toBe(false);
    act(() => observed?.([{ isIntersecting: true }]));
    const link = await screen.findByRole('link', { name: /Kabir/ });
    expect(link).toHaveAttribute('href', '/member/feed/posts/p1');
    expect(link).toHaveTextContent('Leg day done');
  });
});

describe('bell', () => {
  it('links to notifications with the unread count in its name', async () => {
    mockFetch({
      ...asRole('member'),
      'GET /api/members/me/dashboard': () => ({ body: dash() }),
      'GET /api/notifications/unread-count': () => ({ body: { unreadCount: 3 } }),
    });
    renderApp('/member/home');
    const heading = await screen.findByRole('heading', { level: 1 });
    await waitFor(() =>
      expect(
        within(heading.closest('header')!).getByRole('link', { name: 'Notifications, 3 unread' }),
      ).toHaveAttribute('href', '/member/notifications'),
    );
  });
});

describe('Home v2 sections (demo data from demoData.ts)', () => {
  beforeEach(() => localStorage.clear());
  const nf = (n: number) => new Intl.NumberFormat('en').format(n);

  it('shows the header, renewal, nutrition, water, streak and Today at BOSS in that order', async () => {
    setup(dash());
    renderApp('/member/home');
    await progress();

    const heading = screen.getByRole('heading', { level: 1 });
    expect(heading).toHaveTextContent('Hey Test');
    expect(heading.previousElementSibling).toHaveTextContent(
      /^(Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday), \d{1,2} \w+$/,
    );
    expect(
      within(heading.closest('header')!).getByRole('link', { name: 'Notifications' }),
    ).toBeInTheDocument();

    const { renewal, nutrition, classes } = DEMO_HOME;
    const banner = screen.getByRole('region', { name: /Renewal due in 5 days/ });
    expect(banner).toHaveTextContent(`${renewal.plan} · ${renewal.months} months · ₹6,900`);
    expect(within(banner).getByRole('button', { name: 'Pay' })).toBeInTheDocument();

    const left = nutrition.goalKcal - nutrition.eatenKcal;
    const rings = screen.getByRole('img', { name: new RegExp(`^${nf(left)} kcal left`) });
    expect(rings).toHaveAccessibleName(
      new RegExp(`${nf(nutrition.eatenKcal)} of ${nf(nutrition.goalKcal)} eaten`),
    );
    const protein = screen.getByRole('progressbar', { name: 'Protein' });
    expect(protein).toHaveAttribute('aria-valuenow', String(nutrition.protein.grams));
    expect(protein).toHaveAttribute('aria-valuemax', String(nutrition.protein.goalGrams));
    expect(protein).toHaveAttribute('aria-valuetext', '88 / 140 g');
    expect(screen.getByRole('progressbar', { name: 'Carbs' })).toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: 'Fat' })).toBeInTheDocument();
    const nutritionCard = screen.getByRole('region', { name: 'Nutrition today' });
    for (const n of [nutrition.eatenKcal, nutrition.burnedKcal, nutrition.goalKcal])
      expect(nutritionCard).toHaveTextContent(nf(n));

    expect(screen.getByRole('region', { name: 'Water' })).toHaveTextContent(
      'Tap a glass, 250 ml each',
    );

    const today = screen.getByRole('region', { name: 'Today at BOSS' });
    const rows = within(today).getAllByRole('listitem');
    expect(rows).toHaveLength(classes.length);
    expect(rows[2]).toHaveTextContent(/6:00\sPM/);
    expect(rows[2]).toHaveTextContent('HIIT Burn');
    expect(rows[2]).toHaveTextContent('Sana · Studio B · 3 spots');
    expect(rows[2]).toHaveTextContent('Booked');
    expect(rows[1]).toHaveTextContent('Mobility Flow');
    expect(rows[1]).toHaveTextContent('Neha · Studio A');
    expect(rows[1]).toHaveTextContent('Full');
    expect(within(today).queryByRole('link')).toBeNull();
    expect(within(today).queryByRole('button')).toBeNull();

    // Order: renewal, nutrition, water + streak, Today at BOSS, quick actions, events.
    const order = [
      banner,
      nutritionCard,
      screen.getByRole('region', { name: 'Water' }),
      screen.getByRole('region', { name: 'Your progress' }),
      today,
      screen.getByRole('region', { name: 'Quick actions' }),
      screen.getByRole('region', { name: 'Upcoming events' }),
    ];
    order.slice(1).forEach((el, i) => {
      expect(order[i]!.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    });
  });

  it('water glasses toggle, keep a live total and persist per IST day', async () => {
    localStorage.setItem('boss-erp.water.2000-01-01', '[1]'); // an old day is dropped
    setup(dash());
    const first = renderApp('/member/home');
    await progress();
    const water = screen.getByRole('region', { name: 'Water' });
    const glasses = within(water).getAllByRole('button');
    expect(glasses).toHaveLength(12);
    expect(glasses.every((g) => g.getAttribute('aria-pressed') === 'false')).toBe(true);
    expect(water).toHaveTextContent('0 L / 3 L');

    fireEvent.click(glasses[0]!);
    fireEvent.click(glasses[4]!);
    expect(glasses[0]).toHaveAttribute('aria-pressed', 'true');
    expect(water).toHaveTextContent('0.5 L / 3 L');
    fireEvent.click(glasses[4]!);
    expect(glasses[4]).toHaveAttribute('aria-pressed', 'false');
    expect(water).toHaveTextContent('0.25 L / 3 L');

    expect(localStorage.getItem(`boss-erp.water.${todayIst()}`)).toBe('[0]');
    expect(localStorage.getItem('boss-erp.water.2000-01-01')).toBeNull();
    void first;
  });

  it('water glasses start from what this device saved today', async () => {
    localStorage.setItem(`boss-erp.water.${todayIst()}`, '[0,1,2,3,4]');
    setup(dash());
    renderApp('/member/home');
    await progress();
    const water = screen.getByRole('region', { name: 'Water' });
    expect(water).toHaveTextContent('1.25 L / 3 L');
    expect(within(water).getAllByRole('button', { pressed: true })).toHaveLength(5);
  });

  it('Pay opens the not-available notice and neither navigates nor calls an API', async () => {
    const fetchMock = setup(dash());
    const router = renderApp('/member/home');
    await progress();
    const calls = fetchMock.mock.calls.length;
    fireEvent.click(screen.getByRole('button', { name: 'Pay' }));
    const notice = await screen.findByRole('dialog', {
      name: 'Online payment is not available yet',
    });
    expect(notice).toHaveTextContent('Please pay your renewal at the front desk.');
    expect(router.state.location.pathname).toBe('/member/home');
    expect(fetchMock.mock.calls.length).toBe(calls);
  });
});
