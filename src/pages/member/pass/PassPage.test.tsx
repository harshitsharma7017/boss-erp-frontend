import { screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { asRole, mockFetch, renderApp } from '../../../test/render';

afterEach(() => vi.unstubAllGlobals());

const membership = (current: object | null) => ({
  'GET /api/members/me/membership': () => ({
    body: { current, upcoming: null, history: [], trainer: null, batchLabel: null },
  }),
});
const active = {
  id: 'ms1',
  plan: { name: '3 months', modeName: 'Gym', durationMonths: 3 },
  startDate: '2026-12-01',
  endDate: '2027-02-28',
  state: 'active',
  renewal: null,
  daysLeft: 73,
  batchLabel: null,
  trainer: null,
  offer: null,
  feePaise: 800000,
  discountPaise: 0,
  pricePaise: 800000,
  paidPaise: 800000,
  balancePaise: 0,
  soldOn: '2026-12-01',
};

describe('Member entry pass', () => {
  it('shows the notice, the name, the real membership line and a code that is marked as a sample', async () => {
    mockFetch({ ...asRole('member'), ...membership(active) });
    renderApp('/member/pass');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'My entry pass' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('note')).toHaveTextContent('Preview');
    const card = within(screen.getByRole('region', { name: 'Test' }));
    expect(await card.findByText('Gym · 3 months')).toBeInTheDocument();
    expect(card.getByRole('img', { name: 'Sample code, not valid for entry' })).toBeInTheDocument();
    expect(card.getByText(/^New code in \d+ s$/)).toBeInTheDocument();
    expect(card.getByText('Turn up your screen brightness at the desk.')).toBeInTheDocument();
    expect(
      screen.getByText(
        'Sample: the desk cannot scan this yet. Use Check in to scan the desk screen.',
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Go to Check in' })).toHaveAttribute(
      'href',
      '/member/check-in',
    );
  });

  it('says there is no active membership when there is none, and builds no outside link', async () => {
    mockFetch({ ...asRole('member'), ...membership(null) });
    renderApp('/member/pass');
    expect(await screen.findByText('No active membership')).toBeInTheDocument();
    const outside = [...document.querySelectorAll('a[href]')].filter((a) =>
      /^(https?:\/\/wa\.me|sms:|tel:|mailto:)/i.test(a.getAttribute('href') ?? ''),
    );
    expect(outside).toHaveLength(0);
  });

  it.each(['owner', 'admin', 'trainer'] as const)('sends a %s to their own home', async (role) => {
    mockFetch(asRole(role));
    const router = renderApp('/member/pass');
    await screen.findByRole('navigation', { name: 'Primary' });
    expect(router.state.location.pathname).not.toBe('/member/pass');
    expect(screen.queryByRole('heading', { name: 'My entry pass' })).not.toBeInTheDocument();
  });
});
