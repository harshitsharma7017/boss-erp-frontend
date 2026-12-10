import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { asRole, mockFetch, renderApp } from '../test/render';

function stubViewport(desktop: boolean) {
  vi.stubGlobal(
    'matchMedia',
    vi.fn((query: string) => ({
      matches: query.includes('1200') ? desktop : false,
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
  document.body.className = '';
});

describe('AppShell on desktop', () => {
  beforeEach(() => stubViewport(true));

  it('shows the persistent sidebar with the user and sign out, and no hamburger', async () => {
    mockFetch(asRole('trainer'));
    renderApp('/trainer/overview');
    const nav = await screen.findByRole('navigation', { name: 'Primary' });
    expect(within(nav).getByRole('link', { name: 'Scan' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Sign out' })).toBeInTheDocument();
    expect(screen.getByText('Trainer')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Open menu' })).not.toBeInTheDocument();
  });

  it('owner sees a pending count on Swap & Day-off', async () => {
    mockFetch({
      ...asRole('owner'),
      'GET /api/requests?status=pending': () => ({ body: { requests: [{}, {}, {}] } }),
    });
    renderApp('/admin/overview');
    expect(
      await screen.findByRole('link', { name: 'Swap & Day-off, 3 unread' }),
    ).toBeInTheDocument();
  });

  it('admin never asks for pending requests or notifications', async () => {
    const fetchMock = mockFetch(asRole('admin'));
    renderApp('/admin/overview');
    await screen.findByRole('navigation', { name: 'Primary' });
    const urls = fetchMock.mock.calls.map(([u]) => String(u));
    expect(urls.some((u) => u.includes('/requests') || u.includes('/notifications'))).toBe(false);
    expect(screen.queryByRole('link', { name: /Notifications/ })).not.toBeInTheDocument();
  });
});

describe('AppShell drawer (tablet and mobile)', () => {
  beforeEach(() => stubViewport(false));

  it('opens, traps focus, closes on Escape and returns focus to the hamburger', async () => {
    mockFetch(asRole('member'));
    const user = userEvent.setup();
    renderApp('/member/feed');
    const hamburger = await screen.findByRole('button', { name: 'Open menu' });
    expect(screen.queryByRole('navigation', { name: 'Primary' })).not.toBeInTheDocument();

    await user.click(hamburger);
    const dialog = await screen.findByRole('dialog', { name: 'Menu' });
    expect(within(dialog).getByRole('navigation', { name: 'Primary' })).toBeInTheDocument();
    expect(document.body).toHaveClass('scroll-locked');
    await waitFor(() => expect(dialog).toContainElement(document.activeElement as HTMLElement));

    // Tab stays inside the drawer.
    for (let i = 0; i < 15; i++) {
      await user.tab();
      expect(dialog).toContainElement(document.activeElement as HTMLElement);
    }

    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(document.body).not.toHaveClass('scroll-locked');
    expect(hamburger).toHaveFocus();
  });

  it('closes on the scrim and on navigation', async () => {
    mockFetch(asRole('member'));
    const user = userEvent.setup();
    const router = renderApp('/member/feed');
    await user.click(await screen.findByRole('button', { name: 'Open menu' }));
    await user.click(screen.getByTestId('scrim'));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Open menu' }));
    await user.click(screen.getByRole('link', { name: 'Saved' }));
    expect(router.state.location.pathname).toBe('/member/saved');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
