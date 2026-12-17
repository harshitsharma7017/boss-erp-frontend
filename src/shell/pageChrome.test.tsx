import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { asRole, mockFetch, renderApp } from '../test/render';

afterEach(() => vi.unstubAllGlobals());

/** The phone app bar: the Menu button's parent (waits for the shell to load). */
const appBar = async () =>
  (await screen.findByRole('button', { name: 'Menu' })).parentElement as HTMLElement;

describe('no page header bars', () => {
  it('Page renders no visible header bar, only a hidden h1', async () => {
    mockFetch(asRole('member'));
    renderApp('/member/events');
    const h1 = await screen.findByRole('heading', { level: 1 });
    expect(h1).toHaveClass('sr-only');
    expect(h1).toHaveTextContent('Events');
    expect(screen.getByRole('main').querySelector('header')).toBeNull();
    expect(screen.queryByText('Classes and community nights at BOSS')).not.toBeInTheDocument();
  });

  it('page actions sit in the phone app bar, icon-only with accessible names', async () => {
    mockFetch(asRole('owner'));
    renderApp('/admin/overview');
    const bar = await appBar();
    expect(await within(bar).findByRole('button', { name: 'Show gym QR' })).toBeInTheDocument();
    expect(within(bar).getByRole('link', { name: 'Manage roster' })).toHaveAttribute(
      'href',
      '/admin/roster',
    );
    // No Back on a top-level page.
    expect(screen.queryByRole('link', { name: 'Back' })).not.toBeInTheDocument();
  });

  it('on desktop the actions move to the slim toolbar at the top of the content', async () => {
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: query === '(min-width: 1024px)',
      addEventListener: () => {},
      removeEventListener: () => {},
    }));
    mockFetch(asRole('owner'));
    renderApp('/admin/overview');
    const link = await screen.findByRole('link', { name: 'Manage roster' });
    expect((await appBar()).contains(link)).toBe(false);
    expect(screen.getByRole('main').contains(link)).toBe(true);
  });

  it('a sub-page has a Back button in the app bar; Back goes to the parent when entered directly', async () => {
    mockFetch(asRole('member'));
    const user = userEvent.setup();
    const router = renderApp('/member/events/e1');
    const back = await within(await appBar()).findByRole('link', { name: 'Back' });
    expect(back).toHaveAttribute('href', '/member/events');
    await user.click(back);
    await waitFor(() => expect(router.state.location.pathname).toBe('/member/events'));
    // The events list is a top-level page: no Back there (the router's URL changes before the page does).
    await waitFor(() =>
      expect(screen.queryByRole('link', { name: 'Back' })).not.toBeInTheDocument(),
    );
  });

  it('Back steps back one entry when the previous entry is inside the app', async () => {
    mockFetch(asRole('member'));
    const user = userEvent.setup();
    const router = renderApp('/member/home');
    await screen.findByRole('heading', { level: 1 });
    await act(() => router.navigate('/member/events/e1'));
    await user.click(await within(await appBar()).findByRole('link', { name: 'Back' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/member/home'));
  });

  it('staff sub-pages have Back too, to their parent list', async () => {
    mockFetch(asRole('owner'));
    const user = userEvent.setup();
    const router = renderApp('/admin/community/posts/p1');
    await user.click(await within(await appBar()).findByRole('link', { name: 'Back' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/admin/community'));
  });

  it.each(['/member/events/e1', '/member/feed/new', '/member/feed/posts/p1'])(
    'no in-page back link remains on %s',
    async (path) => {
      mockFetch(asRole('member'));
      renderApp(path);
      await within(await appBar()).findByRole('link', { name: 'Back' });
      expect(
        within(screen.getByRole('main')).queryByRole('link', { name: /back|all events/i }),
      ).toBe(null);
    },
  );
});

describe('the app bar avatar on phone top-level pages', () => {
  const yourProfile = (bar: HTMLElement) =>
    within(bar).queryByRole('link', { name: 'Your profile' });

  it.each(['/member/home', '/member/notifications', '/member/challenges', '/member/events'])(
    'shows on %s, linking to the member profile',
    async (path) => {
      mockFetch(asRole('member'));
      renderApp(path);
      const bar = await appBar();
      const link = await within(bar).findByRole('link', { name: 'Your profile' });
      expect(link).toHaveAttribute('href', '/member/profile');
      expect(link).toHaveTextContent('T'); // initials: no photo
    },
  );

  it('uses the photo when one is set', async () => {
    mockFetch({
      'GET /api/auth/me': () => ({
        body: {
          user: {
            id: '1',
            firstName: 'Test',
            email: 't@boss.local',
            phone: null,
            avatarUrl: '/media/u/avatar/a/full.webp',
            role: 'member',
          },
          mustChangePassword: false,
        },
      }),
    });
    renderApp('/member/notifications');
    const link = await within(await appBar()).findByRole('link', { name: 'Your profile' });
    expect(link.querySelector('img')).toHaveAttribute('src', '/media/u/avatar/a/full.webp');
  });

  it('shows on a staff page without actions, linking to the staff profile', async () => {
    mockFetch(asRole('trainer'));
    renderApp('/trainer/notifications');
    const link = await within(await appBar()).findByRole('link', { name: 'Your profile' });
    expect(link).toHaveAttribute('href', '/trainer/profile');
  });

  it('is replaced by the page actions, or by Back, so the bar never crowds', async () => {
    mockFetch(asRole('owner'));
    renderApp('/admin/overview');
    const bar = await appBar();
    await within(bar).findByRole('button', { name: 'Show gym QR' });
    expect(yourProfile(bar)).toBeNull();
  });

  it('is not shown on a sub-page with Back', async () => {
    mockFetch(asRole('member'));
    renderApp('/member/events/e1');
    const bar = await appBar();
    await within(bar).findByRole('link', { name: 'Back' });
    expect(yourProfile(bar)).toBeNull();
  });

  it('is not shown on the profile page itself', async () => {
    mockFetch({
      ...asRole('member'),
      'GET /api/members/me/preferences': () => ({ body: { rankingOptOut: false } }),
    });
    renderApp('/member/profile');
    await screen.findByRole('heading', { level: 1, name: 'Profile' });
    expect(yourProfile(await appBar())).toBeNull();
    expect(screen.queryByRole('link', { name: 'Your profile' })).toBeNull();
  });

  it('is not added on desktop: the sidebar has the user card', async () => {
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: query === '(min-width: 1024px)',
      addEventListener: () => {},
      removeEventListener: () => {},
    }));
    mockFetch(asRole('member'));
    renderApp('/member/notifications');
    await screen.findByRole('heading', { level: 1 });
    expect(screen.queryByRole('link', { name: 'Your profile' })).toBeNull();
  });
});

describe('the drawer and the bottom bar', () => {
  it('the member drawer has no Check in link; the bottom bar keeps it', async () => {
    mockFetch(asRole('member'));
    const user = userEvent.setup();
    renderApp('/member/home');
    await user.click(await screen.findByRole('button', { name: 'Menu' }));
    const drawer = await screen.findByRole('dialog', { name: 'Menu' });
    expect(within(drawer).queryByRole('link', { name: 'Check in' })).toBeNull();
    const tabs = screen.getByRole('navigation', { name: 'Main tabs' });
    expect(within(tabs).getByRole('link', { name: 'Check in' })).toHaveAttribute(
      'href',
      '/member/check-in',
    );
  });
});
