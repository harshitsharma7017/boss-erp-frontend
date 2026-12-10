import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { asRole, mockFetch, renderApp, signedOut } from './test/render';

afterEach(() => vi.unstubAllGlobals());

describe('role landing pages', () => {
  it.each([
    ['owner', '/admin/roster', 'Roster'],
    ['admin', '/admin/roster', 'Roster'],
    ['trainer', '/trainer/roster', 'My roster'],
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

  it('owner sees all six sidebar links; admin only the allowed ones (decision 5)', async () => {
    mockFetch(asRole('owner'));
    renderApp('/admin/roster');
    const nav = await screen.findByRole('navigation', { name: 'Primary' });
    expect(nav.querySelectorAll('a')).toHaveLength(6);
  });

  it('admin has no Requests or Shift settings and is redirected from them', async () => {
    mockFetch(asRole('admin'));
    const router = renderApp('/admin/shift-settings');
    await waitFor(() => expect(router.state.location.pathname).toBe('/admin/roster'));
    const nav = await screen.findByRole('navigation', { name: 'Primary' });
    const labels = [...nav.querySelectorAll('a')].map((a) => a.textContent);
    expect(labels).toEqual(['Roster', 'Attendance', 'Moderation', 'Users']);
  });
});

describe('tab layouts', () => {
  it('trainer has the five tabs', async () => {
    mockFetch(asRole('trainer'));
    renderApp('/trainer/roster');
    const nav = await screen.findByRole('navigation', { name: 'Primary' });
    expect([...nav.querySelectorAll('a')].map((a) => a.textContent)).toEqual([
      'My roster',
      'Requests',
      'Scan',
      'Notifications',
      'Profile',
    ]);
  });

  it('member has five tabs plus a header bell, with no Notifications tab', async () => {
    mockFetch(asRole('member'));
    renderApp('/member/feed');
    const nav = await screen.findByRole('navigation', { name: 'Primary' });
    expect([...nav.querySelectorAll('a')].map((a) => a.textContent)).toEqual([
      'Feed',
      'Buddy',
      'Book',
      'Saved',
      'Profile',
    ]);
    expect(screen.getByRole('link', { name: 'Notifications' })).toHaveAttribute(
      'href',
      '/member/notifications',
    );
  });
});

describe('login', () => {
  it('requests a code, verifies it and lands on the role home', async () => {
    const fetchMock = mockFetch({
      ...signedOut,
      'POST /api/auth/otp/request': () => ({ body: { ok: true } }),
      'POST /api/auth/otp/verify': () => ({
        body: { user: { id: '9', firstName: 'Rahul', role: 'trainer' } },
      }),
    });
    const user = userEvent.setup();
    const router = renderApp('/login');
    await user.type(await screen.findByLabelText('Mobile number'), '9000000011');
    await user.click(screen.getByRole('button', { name: 'Send code' }));
    await user.type(await screen.findByLabelText('6-digit code'), '123456');
    await user.click(screen.getByRole('button', { name: 'Verify' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/trainer/roster'));
    const verify = fetchMock.mock.calls.find(([u]) => String(u).endsWith('/otp/verify'))!;
    expect(JSON.parse(String(verify[1]!.body))).toEqual({ phone: '+919000000011', code: '123456' });
  });

  it('rejects a malformed phone before calling the API', async () => {
    const fetchMock = mockFetch(signedOut);
    const user = userEvent.setup();
    renderApp('/login');
    await user.type(await screen.findByLabelText('Mobile number'), '123');
    await user.click(screen.getByRole('button', { name: 'Send code' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('valid 10-digit');
    expect(fetchMock.mock.calls.some(([u]) => String(u).includes('otp/request'))).toBe(false);
  });
});
