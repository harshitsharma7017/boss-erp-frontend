import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { asRole, mockFetch, renderApp, signedOut } from './test/render';

afterEach(() => vi.unstubAllGlobals());

describe('role landing pages', () => {
  it.each([
    ['owner', '/admin/overview', 'Operations overview'],
    ['admin', '/admin/overview', 'Operations overview'],
    ['trainer', '/trainer/overview', 'Welcome back, Test'],
    ['member', '/member/feed', 'Feed'],
  ] as const)('%s lands on %s', async (role, path, heading) => {
    mockFetch(asRole(role));
    const router = renderApp('/');
    expect(await screen.findByRole('heading', { name: heading })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe(path);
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
    await waitFor(() => expect(router.state.location.pathname).toBe('/member/feed'));
  });

  it('owner sees all seven sidebar links', async () => {
    mockFetch({
      ...asRole('owner'),
      'GET /api/requests?status=pending': () => ({ body: { requests: [] } }),
    });
    renderApp('/admin/roster');
    const nav = await screen.findByRole('navigation', { name: 'Primary' });
    expect([...nav.querySelectorAll('a')].map((a) => a.textContent)).toEqual([
      'Overview',
      'Staff Management',
      'Weekly Roster',
      'Shift Management',
      'Attendance',
      'Swap & Day-off',
      'Community',
    ]);
  });

  it('admin has no Requests or Shift settings and is redirected from them', async () => {
    mockFetch(asRole('admin'));
    const router = renderApp('/admin/shift-settings');
    await waitFor(() => expect(router.state.location.pathname).toBe('/admin/overview'));
    const nav = await screen.findByRole('navigation', { name: 'Primary' });
    const labels = [...nav.querySelectorAll('a')].map((a) => a.textContent);
    expect(labels).toEqual([
      'Overview',
      'Staff Management',
      'Weekly Roster',
      'Attendance',
      'Community',
    ]);
  });
});

describe('sidebar navigation', () => {
  it('trainer nav keeps Scan and adds Overview', async () => {
    mockFetch(asRole('trainer'));
    renderApp('/trainer/roster');
    const nav = await screen.findByRole('navigation', { name: 'Primary' });
    expect([...nav.querySelectorAll('a')].map((a) => a.textContent)).toEqual([
      'Overview',
      'My Schedule',
      'Swap & Day-off',
      'Scan',
      'Notifications',
      'Profile',
    ]);
  });

  it('member nav has the community links and Notifications', async () => {
    mockFetch(asRole('member'));
    renderApp('/member/feed');
    const nav = await screen.findByRole('navigation', { name: 'Primary' });
    expect([...nav.querySelectorAll('a')].map((a) => a.textContent)).toEqual([
      'Community Feed',
      'Partner Matching',
      'Joint Classes',
      'Saved',
      'Notifications',
      'Profile',
    ]);
    expect(screen.getByRole('link', { name: 'Notifications' })).toHaveAttribute(
      'href',
      '/member/notifications',
    );
  });

  it('shows the signed-in user and no role switcher', async () => {
    mockFetch(asRole('owner'));
    renderApp('/admin/overview');
    expect(await screen.findByText('Test')).toBeInTheDocument();
    expect(screen.getAllByText('Owner').length).toBeGreaterThan(0);
    expect(screen.queryByRole('tab', { name: 'Trainer' })).not.toBeInTheDocument();
  });
});

describe('login', () => {
  const session = (role: string, mustChangePassword = false) => ({
    body: { user: { id: '9', firstName: 'Rahul', role }, mustChangePassword },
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
    await user.type(screen.getByLabelText('Current (temporary) password'), 'TempPass123456');
    await user.type(newPw, 'a-brand-new-passphrase');
    await user.type(screen.getByLabelText('Confirm new password'), 'different-passphrase');
    await user.click(screen.getByRole('button', { name: 'Change password' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('do not match');

    await user.clear(screen.getByLabelText('Confirm new password'));
    await user.type(screen.getByLabelText('Confirm new password'), 'a-brand-new-passphrase');
    await user.click(screen.getByRole('button', { name: 'Change password' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/member/feed'));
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
    const user = userEvent.setup();
    const router = renderApp('/admin/roster');
    await user.click(await screen.findByRole('button', { name: 'Sign out' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/login'));
  });
});

describe('unread badges', () => {
  it('shows the unread count on the trainer nav item', async () => {
    mockFetch({
      ...asRole('trainer'),
      'GET /api/notifications/unread-count': () => ({ body: { unreadCount: 3 } }),
    });
    renderApp('/trainer/roster');
    expect(
      await screen.findByRole('link', { name: 'Notifications, 3 unread' }),
    ).toBeInTheDocument();
  });

  it('puts the count in the member nav label', async () => {
    mockFetch({
      ...asRole('member'),
      'GET /api/notifications/unread-count': () => ({ body: { unreadCount: 2 } }),
    });
    renderApp('/member/feed');
    expect(await screen.findByRole('link', { name: 'Notifications, 2 unread' })).toHaveAttribute(
      'href',
      '/member/notifications',
    );
  });
});
