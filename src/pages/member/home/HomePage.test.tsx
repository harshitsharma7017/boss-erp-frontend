import { act, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { DietSummary, MemberDashboard } from '@contract';
import { asRole, mockFetch, renderApp } from '../../../test/render';
import { todayIst } from '../../../lib/dates';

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
const summary = (o: Partial<DietSummary> = {}): DietSummary => ({
  date: '2026-12-14',
  totals: { kcal: 1000, proteinG: 28.5, carbsG: 172, fatG: 22.5 },
  goals: { kcal: 2000, proteinG: 120, carbsG: 225, fatG: 67, isDefault: true, macroKcal: 1983 },
  remaining: { kcal: 1000, proteinG: 91.5, carbsG: 53, fatG: 44.5 },
  mealsLogged: 2,
  ...o,
});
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
  nutrition: summary(),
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

  it('Community preview loads only when near the screen, and has no challenge chip', async () => {
    const fetchMock = setup(
      dash({
        community: { eligible: true, reason: null, challenge: { authorId: 'a1', storyId: 's1' } },
      }),
    );
    renderApp('/member/home');
    await progress();
    expect(screen.queryByRole('link', { name: "Today's challenge" })).not.toBeInTheDocument();
    expect(fetchMock.mock.calls.some(([u]) => String(u).includes('/feed?limit=3'))).toBe(false);
    act(() => observed?.([{ isIntersecting: true }]));
    const link = await screen.findByRole('link', { name: /Kabir/ });
    expect(link).toHaveAttribute('href', '/member/feed/posts/p1');
    expect(link).toHaveTextContent('Leg day done');
  });
});

describe('Home v2 sections (water is demo data from demoData.ts)', () => {
  beforeEach(() => localStorage.clear());

  it('shows the header, nutrition, water and streak in that order, with no Today at BOSS section', async () => {
    setup(dash());
    renderApp('/member/home');
    await progress();

    const heading = screen.getByRole('heading', { level: 1 });
    expect(heading).toHaveTextContent('Hey Test');
    // The date sits on the right in two lines: "14 Dec", then the weekday, in a <time> element.
    const when = heading.parentElement!.querySelector('time')!;
    expect(when).toHaveAttribute('datetime', todayIst());
    const [dateLine, dayLine] = [...when.children].map((c) => c.textContent);
    expect(dateLine).toMatch(/^\d{1,2} [A-Z][a-z]+$/);
    expect(dayLine).toMatch(/^(Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday)$/);
    // No bell in the header (Alerts stays in the bottom nav) and no renewal banner or Pay button.
    expect(within(heading.closest('header')!).queryByRole('link')).toBeNull();
    expect(screen.queryByRole('region', { name: /Renewal/ })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Pay' })).toBeNull();
    expect(screen.queryByText(/Renewal due|₹6,900/)).toBeNull();

    const rings = screen.getByRole('img', { name: /^1,000 kcal left/ });
    expect(rings).toHaveAccessibleName(/1,000 of 2,000 eaten/);
    const protein = screen.getByRole('progressbar', { name: 'Protein' });
    expect(protein).toHaveAttribute('aria-valuenow', '28.5');
    expect(protein).toHaveAttribute('aria-valuemax', '120');
    expect(protein).toHaveAttribute('aria-valuetext', '28.5 / 120 g');
    expect(screen.getByRole('progressbar', { name: 'Carbs' })).toBeInTheDocument();
    expect(screen.getByRole('progressbar', { name: 'Fat' })).toBeInTheDocument();
    const nutritionCard = screen.getByRole('region', { name: 'Nutrition today' });
    expect(nutritionCard).toHaveTextContent('50% of goal');
    expect(nutritionCard).toHaveTextContent('1,000');
    expect(nutritionCard).toHaveTextContent('2,000');

    expect(screen.getByRole('region', { name: 'Water' })).toHaveTextContent(
      'Tap a drop, 250 ml each',
    );

    expect(screen.queryByRole('region', { name: 'Today at BOSS' })).toBeNull();
    expect(screen.queryByText('Today at BOSS')).toBeNull();

    // Order: nutrition, water + streak, quick actions, events.
    const order = [
      nutritionCard,
      screen.getByRole('region', { name: 'Water' }),
      screen.getByRole('region', { name: 'Your progress' }),
      screen.getByRole('region', { name: 'Quick actions' }),
      screen.getByRole('region', { name: 'Upcoming events' }),
    ];
    order.slice(1).forEach((el, i) => {
      expect(order[i]!.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    });
  });

  it('water drops toggle, keep a live total and persist per IST day', async () => {
    localStorage.setItem('boss-erp.water.2000-01-01', '[1]'); // an old day is dropped
    setup(dash());
    const first = renderApp('/member/home');
    await progress();
    const water = screen.getByRole('region', { name: 'Water' });
    const glasses = within(water).getAllByRole('button');
    expect(glasses).toHaveLength(12);
    expect(glasses.every((g) => g.getAttribute('aria-pressed') === 'false')).toBe(true);
    expect(water).toHaveTextContent('0 L / 3 L');
    expect(water).toHaveTextContent('0/12');
    expect(water).toHaveTextContent('3 L left');

    fireEvent.click(glasses[0]!);
    fireEvent.click(glasses[4]!);
    expect(glasses[0]).toHaveAttribute('aria-pressed', 'true');
    expect(water).toHaveTextContent('0.5 L / 3 L');
    expect(water).toHaveTextContent('2/12');
    expect(water).toHaveTextContent('2.5 L left');
    fireEvent.click(glasses[4]!);
    expect(glasses[4]).toHaveAttribute('aria-pressed', 'false');
    expect(water).toHaveTextContent('0.25 L / 3 L');

    expect(localStorage.getItem(`boss-erp.water.${todayIst()}`)).toBe('[0]');
    expect(localStorage.getItem('boss-erp.water.2000-01-01')).toBeNull();
    void first;
  });

  it('water card links to the Water log', async () => {
    setup(dash());
    renderApp('/member/home');
    await progress();
    const water = screen.getByRole('region', { name: 'Water' });
    expect(within(water).getByRole('link', { name: 'Water log' })).toHaveAttribute(
      'href',
      '/member/water',
    );
  });

  it('water card has no Water log link when the preview flag is off', async () => {
    vi.stubEnv('DEV', false);
    setup(dash());
    renderApp('/member/home');
    await progress();
    const water = screen.getByRole('region', { name: 'Water' });
    expect(within(water).queryByRole('link', { name: 'Water log' })).not.toBeInTheDocument();
    vi.unstubAllEnvs();
  });

  it('water tracker announces goal reached when all drops are logged', async () => {
    localStorage.setItem(
      `boss-erp.water.${todayIst()}`,
      JSON.stringify(Array.from({ length: 12 }, (_, i) => i)),
    );
    setup(dash());
    renderApp('/member/home');
    await progress();
    const water = screen.getByRole('region', { name: 'Water' });
    expect(water).toHaveTextContent('3 L / 3 L');
    expect(water).toHaveTextContent('12/12');
    expect(water).toHaveTextContent('Goal reached');
  });

  it('water drops start from what this device saved today', async () => {
    localStorage.setItem(`boss-erp.water.${todayIst()}`, '[0,1,2,3,4]');
    setup(dash());
    renderApp('/member/home');
    await progress();
    const water = screen.getByRole('region', { name: 'Water' });
    expect(water).toHaveTextContent('1.25 L / 3 L');
    expect(within(water).getAllByRole('button', { pressed: true })).toHaveLength(5);
  });

  it('water drops are solid blue when filled and outline-only when empty', async () => {
    setup(dash());
    renderApp('/member/home');
    await progress();
    const drops = within(screen.getByRole('region', { name: 'Water' })).getAllByRole('button');
    expect(drops).toHaveLength(12);
    for (const d of drops) {
      expect(d.querySelector('svg path')).not.toBeNull();
      expect(d.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
    }
    expect(drops[0]).toHaveAccessibleName('Drop 1 of 12');
    fireEvent.click(drops[0]!);
    expect(drops[0]).toHaveAttribute('aria-pressed', 'true');
    expect(drops[1]).toHaveAttribute('aria-pressed', 'false');
  });
});

describe('Home nutrition card on real data (Diet-09)', () => {
  const card = () => screen.findByRole('region', { name: 'Nutrition today' });

  it('shows the dashboard numbers and nothing from the old demo data', async () => {
    setup(dash());
    renderApp('/member/home');
    await progress();
    const c = await card();
    expect(c).toHaveTextContent('1,000');
    expect(c).toHaveTextContent('2,000');
    for (const old of ['1,240', '2,100', '410', '860']) expect(c).not.toHaveTextContent(old);
    expect(c).not.toHaveTextContent(/Burned/i);
    expect(screen.queryByText(/Burned/i)).toBeNull();
    expect(within(c).getByRole('link', { name: 'Open diet' })).toHaveAttribute(
      'href',
      '/member/diet',
    );
  });

  it('uses the member goals, not fixed ones', async () => {
    setup(
      dash({
        nutrition: summary({
          totals: { kcal: 1300, proteinG: 90, carbsG: 100, fatG: 30 },
          goals: {
            kcal: 2600,
            proteinG: 160,
            carbsG: 300,
            fatG: 80,
            isDefault: false,
            macroKcal: 2560,
          },
          remaining: { kcal: 1300, proteinG: 70, carbsG: 200, fatG: 50 },
        }),
      }),
    );
    renderApp('/member/home');
    await progress();
    const c = await card();
    expect(c).toHaveTextContent('50% of goal');
    expect(screen.getByRole('progressbar', { name: 'Protein' })).toHaveAttribute(
      'aria-valuetext',
      '90 / 160 g',
    );
  });

  it('says "over" when the goal is passed', async () => {
    setup(
      dash({
        nutrition: summary({
          totals: { kcal: 2300, proteinG: 130, carbsG: 250, fatG: 80 },
          remaining: { kcal: -300, proteinG: -10, carbsG: -25, fatG: -13 },
        }),
      }),
    );
    renderApp('/member/home');
    await progress();
    const c = await card();
    expect(screen.getByRole('img', { name: /^300 kcal over the goal/ })).toBeInTheDocument();
    expect(c).toHaveTextContent('kcal over');
    expect(c).not.toHaveTextContent('kcal left');
  });

  it('shows an empty state with a Log a meal link when nothing is logged', async () => {
    setup(
      dash({
        nutrition: summary({
          totals: { kcal: 0, proteinG: 0, carbsG: 0, fatG: 0 },
          remaining: { kcal: 2000, proteinG: 120, carbsG: 225, fatG: 67 },
          mealsLogged: 0,
        }),
      }),
    );
    renderApp('/member/home');
    await progress();
    const c = await card();
    expect(c).toHaveTextContent('Nothing logged today');
    expect(within(c).getByRole('link', { name: 'Log a meal' })).toHaveAttribute(
      'href',
      '/member/diet',
    );
    expect(within(c).queryByRole('link', { name: 'Open diet' })).toBeNull();
  });

  it('draws its chrome before the data arrives, busy, with dashes instead of numbers', async () => {
    mockFetch({
      ...asRole('member'),
      'GET /api/members/me/dashboard': () => new Promise(() => {}) as never,
    });
    renderApp('/member/home');
    const c = await card();
    expect(c).toHaveAttribute('aria-busy', 'true');
    expect(c).toHaveTextContent('–');
    expect(within(c).getByRole('progressbar', { name: 'Protein' })).toBeInTheDocument();
    expect(within(c).queryByRole('link')).toBeNull();
    for (const old of ['1,240', '2,100']) expect(c).not.toHaveTextContent(old);
  });

  it('keeps the chrome and says it could not load when the dashboard fails', async () => {
    setup(null, 500);
    renderApp('/member/home');
    const c = await card();
    await within(c).findByText("Couldn't load today's meals");
    expect(c).not.toHaveAttribute('aria-busy');
    // The existing Retry in the streak slot refetches the same query.
    expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument();
  });
});
