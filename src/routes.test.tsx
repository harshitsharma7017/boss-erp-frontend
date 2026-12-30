import { act, cleanup, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { inquiry } from './admin/inquiries/inquiryTestKit';
import { asRole, mockFetch, renderApp, signedOut } from './test/render';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

// Tests that list every nav link run with the preview pages off; the Coming soon section has its own tests.
const withoutPreview = () => vi.stubEnv('DEV', false);

describe('role landing pages', () => {
  it.each([
    ['owner', '/admin/overview', 'Operations overview'],
    ['admin', '/admin/overview', 'Operations overview'],
    ['trainer', '/trainer/overview', 'Trainer portal'],
    ['member', '/member/home', 'Hey Test'],
  ] as const)('%s lands on %s', async (role, path, heading) => {
    mockFetch(asRole(role));
    const router = renderApp('/');
    expect(await screen.findByRole('heading', { name: heading })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe(path);
  });

  it.each([
    ['trainer', '/trainer', '/trainer/overview'],
    ['member', '/member', '/member/home'],
  ] as const)('%s at %s (no subpath) redirects to %s', async (role, from, to) => {
    mockFetch(asRole(role));
    const router = renderApp(from);
    await waitFor(() => expect(router.state.location.pathname).toBe(to));
  });

  it('signed-out users go to the login page', async () => {
    mockFetch(signedOut);
    const router = renderApp('/admin/roster');
    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/login');
  });
});

describe('route guards', () => {
  it.each(['trainer', 'member'] as const)('%s cannot reach admin routes', async (role) => {
    mockFetch(asRole(role));
    const router = renderApp('/admin/shift-settings');
    await waitFor(() => expect(router.state.location.pathname).not.toMatch(/^\/admin/));
    expect(screen.queryByRole('link', { name: 'Shift settings' })).not.toBeInTheDocument();
  });

  it('members cannot open trainer screens and trainers cannot open member screens', async () => {
    mockFetch(asRole('member'));
    const router = renderApp('/trainer/scan');
    await waitFor(() => expect(router.state.location.pathname).toBe('/member/home'));
  });

  it('owner sees every operations link; admin only the allowed ones (decision 5)', async () => {
    withoutPreview();
    mockFetch(asRole('owner'));
    renderApp('/admin/roster');
    const nav = await screen.findByRole('navigation', { name: 'Primary' });
    expect([...nav.querySelectorAll('a')].map((a) => a.textContent)).toEqual([
      'Overview',
      'Gyms',
      'Staff Directory',
      'Inquiries',
      'AI calls',
      'Weekly Roster',
      'Shift Management',
      'Attendance',
      'Absences',
      'Swap & Day-off',
      'Members',
      'Renewals',
      'Payments',
      'Plans and offers',
      'Trainer load',
      'Expenses',
      'Reports',
      'Team',
      'Community',
      'Events',
      'Moderation',
    ]);
    // v3 (D7): two presentation groups, same items and permissions.
    expect([...nav.querySelectorAll('p')].map((p) => p.textContent)).toEqual([
      'Operations',
      'Business',
      'Community',
    ]);
  });

  it('admin has no Requests or Shift Management and is redirected from them', async () => {
    withoutPreview();
    mockFetch(asRole('admin'));
    const router = renderApp('/admin/shift-settings');
    await waitFor(() => expect(router.state.location.pathname).toBe('/admin/overview'));
    const nav = await screen.findByRole('navigation', { name: 'Primary' });
    const labels = [...nav.querySelectorAll('a')].map((a) => a.textContent);
    expect(labels).toEqual([
      'Overview',
      'Staff Directory',
      'Inquiries',
      'AI calls',
      'Weekly Roster',
      'Attendance',
      'Absences',
      'Members',
      'Renewals',
      'Payments',
      'Plans and offers',
      'Trainer load',
      'Team',
      'Community',
      'Events',
      'Moderation',
    ]);
    expect([...nav.querySelectorAll('p')].map((p) => p.textContent)).toEqual([
      'Operations',
      'Business',
      'Community',
    ]);
  });
});

describe('finance routes (X-01 UI)', () => {
  it.each([
    ['owner', '/admin/members'],
    ['admin', '/admin/payments'],
    ['admin', '/admin/renewals'],
    ['owner', '/admin/renewals'],
    ['admin', '/admin/catalog'],
    ['owner', '/admin/trainers'],
    ['owner', '/admin/expenses'],
    ['owner', '/admin/reports'],
  ] as const)('%s can reach %s', async (role, path) => {
    mockFetch({
      ...asRole(role),
      'GET /api/admin/members': () => ({ body: { items: [], nextCursor: null } }),
    });
    const router = renderApp(path);
    await screen.findByRole('navigation', { name: 'Primary' });
    expect(router.state.location.pathname).toBe(path);
  });

  it.each(['trainer', 'member'] as const)(
    '%s cannot reach members, renewals, payments, catalog or trainer load',
    async (role) => {
      mockFetch(asRole(role));
      for (const path of [
        '/admin/members',
        '/admin/renewals',
        '/admin/payments',
        '/admin/catalog',
        '/admin/trainers',
      ]) {
        const router = renderApp(path);
        await waitFor(() => expect(router.state.location.pathname).not.toMatch(/^\/admin/));
      }
    },
  );

  it('sends the admin, trainer and member away from the owner-only Expenses and Reports pages', async () => {
    for (const [role, home] of [
      ['admin', '/admin/overview'],
      ['trainer', '/trainer/overview'],
      ['member', '/member/home'],
    ] as const) {
      mockFetch(asRole(role));
      for (const path of ['/admin/expenses', '/admin/reports']) {
        const router = renderApp(path);
        await waitFor(() => expect(router.state.location.pathname).toBe(home));
        expect(screen.queryByRole('link', { name: /^(Expenses|Reports)$/ })).toBeNull();
        cleanup();
      }
    }
  });

  it('a trainer reaches My clients and not the member Membership page', async () => {
    mockFetch({
      ...asRole('trainer'),
      'GET /api/trainer/clients': () => ({ body: { current: [], past: [] } }),
    });
    const router = renderApp('/trainer/clients');
    await waitFor(() => expect(router.state.location.pathname).toBe('/trainer/clients'));
    await router.navigate('/member/membership');
    await waitFor(() => expect(router.state.location.pathname).toBe('/trainer/overview'));
  });

  it('a member reaches Membership and not the trainer clients', async () => {
    mockFetch({
      ...asRole('member'),
      'GET /api/members/me/membership': () => ({
        body: { current: null, upcoming: null, history: [], trainer: null, batchLabel: null },
      }),
      'GET /api/members/me/payments': () => ({ body: { payments: [] } }),
    });
    const router = renderApp('/member/membership');
    await waitFor(() => expect(router.state.location.pathname).toBe('/member/membership'));
    await router.navigate('/trainer/clients');
    await waitFor(() => expect(router.state.location.pathname).toBe('/member/home'));
  });

  it('the bottom tab bars stay at five tabs for every role', async () => {
    for (const [role, path] of [
      ['owner', '/admin/members'],
      ['admin', '/admin/members'],
      ['trainer', '/trainer/overview'],
    ] as const) {
      mockFetch({
        ...asRole(role),
        'GET /api/admin/members': () => ({ body: { items: [], nextCursor: null } }),
      });
      renderApp(path);
      const tabs = await screen.findByRole('navigation', { name: 'Main tabs' });
      expect(tabs.querySelectorAll('a, button')).toHaveLength(5);
      cleanup();
    }
  });
});

describe('navigation', () => {
  const links = (nav: HTMLElement) => [...nav.querySelectorAll('a')].map((a) => a.textContent);

  it('trainer sidebar lists only screens that exist; the tab bar has at most five items', async () => {
    withoutPreview();
    mockFetch(asRole('trainer'));
    renderApp('/trainer/roster');
    const nav = await screen.findByRole('navigation', { name: 'Primary' });
    expect(links(nav)).toEqual([
      'Trainer Portal',
      'My roster',
      'My clients',
      'My work',
      'Requests',
      'Scan',
      'Notifications',
    ]);
    const tabs = screen.getByRole('navigation', { name: 'Main tabs' });
    expect(tabs.querySelectorAll('a, button')).toHaveLength(5);
  });

  it('member sidebar: Home first, then Community, Gym Buddy, booking, saved posts and notifications (no Check in, it is the centre tab)', async () => {
    withoutPreview();
    mockFetch(asRole('member'));
    renderApp('/member/feed');
    const nav = await screen.findByRole('navigation', { name: 'Primary' });
    expect(links(nav)).toEqual([
      'Home',
      'Diet',
      'Water',
      'My progress',
      'Levels',
      'My plan',
      'Membership',
      'Community Feed',
      'Partner Matching',
      'Joint Booking',
      'Events',
      'Saved posts',
      'Notifications',
    ]);
    expect(within(nav).getByRole('link', { name: 'Notifications' })).toHaveAttribute(
      'href',
      '/member/notifications',
    );
    const tabs = screen.getByRole('navigation', { name: 'Main tabs' });
    // Home, Community, the raised Check in, Partners, Alerts; no More (the header Menu holds everything).
    expect([...tabs.querySelectorAll('a, button')].map((el) => el.textContent)).toEqual([
      'Home',
      'Community',
      'Check in',
      'Partners',
      'Alerts',
    ]);
  });

  it('with the preview flag on the drawer lists Challenges last, under Coming soon, and not in the bottom bar', async () => {
    mockFetch(asRole('member'));
    const user = userEvent.setup();
    renderApp('/member/home');
    await user.click(await screen.findByRole('button', { name: 'Menu' }));
    const dialog = await screen.findByRole('dialog', { name: 'Menu' });
    const labels = within(dialog.querySelector('nav')!)
      .getAllByRole('link')
      .map((a) => a.textContent);
    expect(labels.at(-1)).toBe('Challenges');
    expect(within(dialog).getByText('Coming soon')).toBeInTheDocument();
    expect(labels.indexOf('Diet')).toBe(labels.indexOf('Home') + 1);
    expect(within(dialog).getByRole('link', { name: 'Diet' })).toHaveAttribute(
      'href',
      '/member/diet',
    );
    expect(within(dialog).getByRole('link', { name: 'Saved posts' })).toBeInTheDocument();
    expect(within(dialog).getByRole('link', { name: 'Challenges' })).toHaveAttribute(
      'href',
      '/member/challenges',
    );
    const tabs = screen.getByRole('navigation', { name: 'Main tabs' });
    expect(tabs.querySelectorAll('a, button')).toHaveLength(5);
    expect(within(tabs).queryByRole('link', { name: 'Challenges' })).not.toBeInTheDocument();
    expect(within(tabs).queryByRole('link', { name: 'Diet' })).not.toBeInTheDocument();
  });

  it('with the preview flag off the member drawer has no Challenges and no Coming soon', async () => {
    withoutPreview();
    mockFetch(asRole('member'));
    const user = userEvent.setup();
    renderApp('/member/home');
    await user.click(await screen.findByRole('button', { name: 'Menu' }));
    const dialog = await screen.findByRole('dialog', { name: 'Menu' });
    expect(within(dialog).queryByRole('link', { name: 'Challenges' })).not.toBeInTheDocument();
    expect(within(dialog).queryByText('Coming soon')).not.toBeInTheDocument();
  });

  it('the new-post + sits in the app bar on the feed route only, and links to the composer', async () => {
    mockFetch({
      ...asRole('member'),
      'GET /api/feed/me': () => ({
        body: { eligibility: { ok: true, reason: null }, channels: [] },
      }),
      'GET /api/feed': () => ({ body: { posts: [], nextCursor: null } }),
    });
    const router = renderApp('/member/feed');
    const plus = await screen.findByRole('link', { name: 'New post' });
    expect(plus).toHaveAttribute('href', '/member/feed/new');
    // It lives in the shell app bar's slot (its controls wrapper is the slot's child), after Menu.
    expect(plus.parentElement?.parentElement?.previousElementSibling?.previousElementSibling).toBe(
      screen.getByRole('button', { name: 'Menu' }),
    );
    expect(screen.getByRole('heading', { level: 1, name: 'Community' })).toHaveClass('sr-only');
    await act(() => router.navigate('/member/events'));
    await waitFor(() => expect(router.state.location.pathname).toBe('/member/events'));
    expect(screen.queryByRole('link', { name: 'New post' })).not.toBeInTheDocument();
    await act(() => router.navigate('/member/home'));
    await waitFor(() => expect(router.state.location.pathname).toBe('/member/home'));
    expect(screen.queryByRole('link', { name: 'New post' })).not.toBeInTheDocument();
  });

  it('the tab indicator sits on the active tab and hides on pages that are not a tab', async () => {
    mockFetch(asRole('member'));
    const user = userEvent.setup();
    renderApp('/member/buddy');
    const tabs = await screen.findByRole('navigation', { name: 'Main tabs' });
    const indicator = tabs.firstElementChild as HTMLElement;
    expect(indicator.style.getPropertyValue('--i')).toBe('3');
    expect(indicator.style.getPropertyValue('--n')).toBe('5');
    expect(indicator).not.toHaveAttribute('data-hidden');
    await user.click(within(tabs).getByRole('link', { name: 'Community' }));
    await waitFor(() => expect(indicator.style.getPropertyValue('--i')).toBe('1'));
    // The raised Check in button has its own active state: the sliding pill hides.
    await user.click(within(tabs).getByRole('link', { name: 'Check in' }));
    await waitFor(() => expect(indicator).toHaveAttribute('data-hidden'));
    await waitFor(() =>
      expect(within(tabs).getByRole('link', { name: 'Check in' })).toHaveAttribute(
        'aria-current',
        'page',
      ),
    );
    await user.click(within(tabs).getByRole('link', { name: 'Home' }));
    await waitFor(() => expect(indicator).not.toHaveAttribute('data-hidden'));
    await user.click(await screen.findByRole('button', { name: 'Menu' }));
    await user.click(
      within(await screen.findByRole('dialog')).getByRole('link', { name: 'Test, open profile' }),
    );
    await waitFor(() => expect(indicator).toHaveAttribute('data-hidden'));
  });

  it('the brand subtitle names the home gym; the owner, who has none, sees Operations ERP', async () => {
    mockFetch(asRole('member'));
    renderApp('/member/feed');
    await screen.findByRole('navigation', { name: 'Primary' });
    expect(screen.queryByText('Operations ERP')).not.toBeInTheDocument();
    expect(
      within(screen.getByRole('complementary')).getByText('BOSS Fitness').nextElementSibling,
    ).toHaveTextContent('Saibaba Colony');
  });

  it('the header Menu opens a drawer with every item, the theme toggle and sign out; a link closes it', async () => {
    withoutPreview();
    mockFetch(asRole('owner'));
    const user = userEvent.setup();
    const router = renderApp('/admin/roster');
    const menu = await screen.findByRole('button', { name: 'Menu' });
    expect(menu).toHaveAttribute('aria-haspopup', 'dialog');
    expect(menu).toHaveAttribute('aria-expanded', 'false');
    await user.click(menu);
    expect(menu).toHaveAttribute('aria-expanded', 'true');
    const dialog = await screen.findByRole('dialog', { name: 'Menu' });
    expect(
      within(dialog.querySelector('nav')!)
        .getAllByRole('link')
        .map((a) => a.textContent),
    ).toEqual([
      'Overview',
      'Gyms',
      'Staff Directory',
      'Inquiries',
      'AI calls',
      'Weekly Roster',
      'Shift Management',
      'Attendance',
      'Absences',
      'Swap & Day-off',
      'Members',
      'Renewals',
      'Payments',
      'Plans and offers',
      'Trainer load',
      'Expenses',
      'Reports',
      'Team',
      'Community',
      'Events',
      'Moderation',
    ]);
    expect(within(dialog).getByRole('link', { name: 'Test, open profile' })).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Sign out' })).toBeInTheDocument();
    expect(
      within(dialog).getByRole('button', { name: /Switch to light mode/ }),
    ).toBeInTheDocument();
    await user.click(within(dialog).getByRole('link', { name: 'Shift Management' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/admin/shift-settings'));
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Menu' })).toBeNull());
    expect(menu).toHaveAttribute('aria-expanded', 'false');
  });

  it.each([
    ['owner', '/admin/roster', '/admin/profile'],
    ['admin', '/admin/roster', '/admin/profile'],
    ['trainer', '/trainer/roster', '/trainer/profile'],
    ['member', '/member/feed', '/member/profile'],
  ] as const)(
    '%s reaches Profile from the sidebar footer and the Menu drawer',
    async (role, from, to) => {
      mockFetch(asRole(role));
      const user = userEvent.setup();
      const router = renderApp(from);
      const footer = await screen.findByRole('link', { name: 'Test, open profile' });
      expect(footer).toHaveAttribute('href', to);
      await user.click(await screen.findByRole('button', { name: 'Menu' }));
      const dialog = await screen.findByRole('dialog', { name: 'Menu' });
      await user.click(within(dialog).getByRole('link', { name: 'Test, open profile' }));
      await waitFor(() => expect(router.state.location.pathname).toBe(to));
      expect(await screen.findByRole('heading', { name: 'Profile' })).toBeInTheDocument();
      expect(screen.getByText('test@boss.local')).toBeInTheDocument();
    },
  );
});

describe('login', () => {
  const session = (role: string, mustChangePassword = false) => ({
    body: {
      user: { id: '9', firstName: 'Rahul', email: 'rahul@boss.local', phone: null, role },
      mustChangePassword,
    },
  });

  it('posts email and password and lands on the role home', async () => {
    const fetchMock = mockFetch({
      ...signedOut,
      'POST /api/auth/login': () => session('trainer'),
    });
    const user = userEvent.setup();
    const router = renderApp('/login');
    const email = await screen.findByLabelText('Email');
    expect(email).toHaveAttribute('autocomplete', 'username');
    expect(screen.getByLabelText('Password')).toHaveAttribute('autocomplete', 'current-password');
    await user.type(email, 'rahul@boss.local');
    await user.type(screen.getByLabelText('Password'), 'BossFitness#2026');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/trainer/overview'));
    const call = fetchMock.mock.calls.find(([u]) => String(u).endsWith('/auth/login'))!;
    expect(JSON.parse(String(call[1]!.body))).toEqual({
      email: 'rahul@boss.local',
      password: 'BossFitness#2026',
    });
  });

  it('shows and hides the typed password with the eye button, and still signs in', async () => {
    const fetchMock = mockFetch({
      ...signedOut,
      'POST /api/auth/login': () => session('trainer'),
    });
    const user = userEvent.setup();
    renderApp('/login');
    await user.type(await screen.findByLabelText('Email'), 'rahul@boss.local');
    const password = screen.getByLabelText('Password');
    await user.type(password, 'BossFitness#2026');
    expect(password).toHaveAttribute('type', 'password');
    const eye = screen.getByRole('button', { name: 'Show Password' });
    expect(eye).toHaveAttribute('aria-pressed', 'false');
    await user.click(eye);
    expect(password).toHaveAttribute('type', 'text');
    expect(password).toHaveValue('BossFitness#2026');
    const hide = screen.getByRole('button', { name: 'Hide Password' });
    expect(hide).toHaveAttribute('aria-pressed', 'true');
    await user.click(hide);
    expect(password).toHaveAttribute('type', 'password');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    await waitFor(() =>
      expect(fetchMock.mock.calls.some(([u]) => String(u).endsWith('/auth/login'))).toBe(true),
    );
  });

  it.each([
    [401, 'Invalid email or password'],
    [429, 'Too many attempts'],
  ])('shows a generic message on %i', async (status, text) => {
    mockFetch({
      ...signedOut,
      'POST /api/auth/login': () => ({ status, body: { error: { message: 'x' } } }),
    });
    const user = userEvent.setup();
    renderApp('/login');
    await user.type(await screen.findByLabelText('Email'), 'a@boss.local');
    await user.type(screen.getByLabelText('Password'), 'whatever-password');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(text);
  });

  it('sends a user with a temporary password to change it before anything else', async () => {
    mockFetch({
      ...signedOut,
      'POST /api/auth/login': () => session('member', true),
      'POST /api/auth/change-password': () => session('member'),
    });
    const user = userEvent.setup();
    const router = renderApp('/login');
    await user.type(await screen.findByLabelText('Email'), 'new@boss.local');
    await user.type(screen.getByLabelText('Password'), 'TempPass123456');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/change-password'));

    // Other pages bounce back here while the flag is set.
    await router.navigate('/member/feed');
    await waitFor(() => expect(router.state.location.pathname).toBe('/change-password'));

    const newPw = screen.getByLabelText('New password');
    expect(newPw).toHaveAttribute('autocomplete', 'new-password');
    // Each of the three fields has its own eye button.
    for (const field of ['Current (temporary) password', 'New password', 'Confirm new password']) {
      const input = screen.getByLabelText(field);
      await user.click(screen.getByRole('button', { name: `Show ${field}` }));
      expect(input).toHaveAttribute('type', 'text');
      await user.click(screen.getByRole('button', { name: `Hide ${field}` }));
      expect(input).toHaveAttribute('type', 'password');
    }
    await user.type(screen.getByLabelText('Current (temporary) password'), 'TempPass123456');
    await user.type(newPw, 'a-brand-new-passphrase');
    await user.type(screen.getByLabelText('Confirm new password'), 'different-passphrase');
    await user.click(screen.getByRole('button', { name: 'Change password' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('do not match');

    await user.clear(screen.getByLabelText('Confirm new password'));
    await user.type(screen.getByLabelText('Confirm new password'), 'a-brand-new-passphrase');
    await user.click(screen.getByRole('button', { name: 'Change password' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/member/home'));
  });

  it('redirects a mustChangePassword session from any guarded route', async () => {
    mockFetch(asRole('admin', true));
    const router = renderApp('/admin/roster');
    await waitFor(() => expect(router.state.location.pathname).toBe('/change-password'));
  });
});

describe('sign out', () => {
  it('returns to the login page', async () => {
    mockFetch({ ...asRole('owner'), 'POST /api/auth/logout': () => ({ body: { ok: true } }) });
    document.cookie = 'csrf=t';
    const del = vi.fn(async () => true);
    vi.stubGlobal('caches', { delete: del });
    const user = userEvent.setup();
    const router = renderApp('/admin/roster');
    await user.click(await screen.findByRole('button', { name: 'Sign out' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/login'));
    expect(del).toHaveBeenCalledWith('boss-media');
    vi.unstubAllGlobals();
  });
});

describe('unread badges', () => {
  it('shows the unread count on the trainer Notifications link', async () => {
    mockFetch({
      ...asRole('trainer'),
      'GET /api/notifications/unread-count': () => ({ body: { unreadCount: 3 } }),
    });
    renderApp('/trainer/roster');
    const nav = await screen.findByRole('navigation', { name: 'Primary' });
    expect(
      await within(nav).findByRole('link', { name: 'Notifications, 3 unread' }),
    ).toBeInTheDocument();
  });

  it('puts the count in the member Notifications label (sidebar and tab bar)', async () => {
    mockFetch({
      ...asRole('member'),
      'GET /api/notifications/unread-count': () => ({ body: { unreadCount: 2 } }),
    });
    renderApp('/member/feed');
    expect(await screen.findAllByRole('link', { name: 'Notifications, 2 unread' })).toHaveLength(2);
  });

  it('puts the waiting invites in the member Partners label', async () => {
    const person = { id: 'k', firstName: 'Kabir', role: 'member' };
    const invite = (id: string) => ({
      id,
      direction: 'received',
      member: person,
      usualSlot: '18:30',
      goal: 'muscle_gain',
      reasons: [],
      status: 'pending',
      createdAt: '2026-12-11T05:00:00.000Z',
      expiresAt: '2026-12-18T05:00:00.000Z',
    });
    mockFetch({
      ...asRole('member'),
      'GET /api/buddy/me': () => ({
        body: {
          eligibility: { ok: true, reason: null },
          gender: null,
          womenOnly: { available: false, reason: 'not_female' },
          profile: {
            goal: 'muscle_gain',
            usualSlot: '18:30',
            workoutType: 'weights',
            level: 'intermediate',
            bio: '',
            womenOnly: false,
            consentAt: '2026-12-01T00:00:00.000Z',
            updatedAt: '2026-12-01T00:00:00.000Z',
          },
        },
      }),
      'GET /api/buddy/invites': () => ({
        body: { received: [invite('a'), invite('b')], sent: [] },
      }),
    });
    renderApp('/member/profile');
    expect(
      await screen.findAllByRole('link', { name: 'Partner Matching, 2 invites' }),
    ).toHaveLength(2);
  });
});

describe('inquiries (INQ-15, INQ-17)', () => {
  const due = {
    'GET /api/admin/inquiries?view=due': () => ({ body: { inquiries: [], nextCursor: null } }),
  };

  it.each(['owner', 'admin'] as const)('%s reaches the list and a detail page', async (role) => {
    mockFetch({
      ...asRole(role),
      ...due,
      'GET /api/admin/inquiries/i1': () => ({ body: { inquiry: inquiry({ name: 'Ananya Rao' }) } }),
    });
    const router = renderApp('/admin/inquiries');
    expect(await screen.findByRole('heading', { name: 'Inquiries' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/admin/inquiries');
    await act(() => router.navigate('/admin/inquiries/i1'));
    expect(await screen.findByRole('region', { name: 'Ananya Rao' })).toBeInTheDocument();
  });

  it.each(['trainer', 'member'] as const)('%s is redirected away from inquiries', async (role) => {
    mockFetch(asRole(role));
    const router = renderApp('/admin/inquiries');
    await waitFor(() => expect(router.state.location.pathname).not.toMatch(/^\/admin/));
    expect(screen.queryByRole('link', { name: /Inquiries/ })).not.toBeInTheDocument();
  });

  it('the nav badge reads "Inquiries, 2 due", and refreshes after a follow-up (INQ-17)', async () => {
    let count = 2;
    const withFollowUp = inquiry({ id: 'i1', followUps: [] });
    mockFetch({
      ...asRole('owner'),
      'GET /api/auth/csrf': () => ({ body: { csrfToken: 'x' } }),
      'GET /api/admin/inquiries/due-count': () => ({ body: { count } }),
      'GET /api/admin/inquiries/i1': () => ({ body: { inquiry: withFollowUp } }),
      'POST /api/admin/inquiries/i1/follow-ups': () => {
        count = 1;
        return { status: 201, body: { inquiry: withFollowUp } };
      },
    });
    renderApp('/admin/inquiries/i1');
    const nav = await screen.findByRole('navigation', { name: 'Primary' });
    expect(await within(nav).findByRole('link', { name: 'Inquiries, 2 due' })).toHaveAttribute(
      'href',
      '/admin/inquiries',
    );
    const form = await screen.findByRole('region', { name: 'Add follow-up' });
    await userEvent.type(within(form).getByLabelText('Note'), 'Called');
    await userEvent.click(within(form).getByRole('button', { name: 'Save follow-up' }));
    expect(await within(nav).findByRole('link', { name: 'Inquiries, 1 due' })).toBeInTheDocument();
  });

  it('the Renewals badge reads the due plus overdue count, for owner and admin only (FIN-10)', async () => {
    const counts = { 'GET /api/admin/renewals/count': () => ({ body: { due: 1, overdue: 2 } }) };
    mockFetch({ ...asRole('admin'), ...counts });
    renderApp('/admin/overview');
    const nav = await screen.findByRole('navigation', { name: 'Primary' });
    expect(
      await within(nav).findByRole('link', { name: 'Renewals, 3 due or overdue' }),
    ).toHaveAttribute('href', '/admin/renewals');
    cleanup();
    const f = mockFetch({ ...asRole('trainer'), ...counts });
    renderApp('/trainer/overview');
    await screen.findByRole('navigation', { name: 'Primary' });
    expect(f.mock.calls.map(([u]) => String(u))).not.toContain('/api/admin/renewals/count');
  });

  it('owner and admin see Inquiries in the phone Menu drawer too', async () => {
    mockFetch(asRole('admin'));
    renderApp('/admin/overview');
    await userEvent.click(await screen.findByRole('button', { name: 'Menu' }));
    const dialog = await screen.findByRole('dialog', { name: 'Menu' });
    expect(within(dialog).getByRole('link', { name: 'Inquiries' })).toHaveAttribute(
      'href',
      '/admin/inquiries',
    );
  });
});
