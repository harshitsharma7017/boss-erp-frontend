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

const PASS = {
  'GET /api/members/me/pass': () => ({
    body: {
      payload: 'BOSS4.main.ref.123.sig',
      svg: '<svg xmlns="http://www.w3.org/2000/svg"></svg>',
      expiresAt: '2026-12-22T10:00:30.000Z',
      refreshAfterSeconds: 20,
    },
  }),
};

describe('Member entry pass', () => {
  it('shows the name, the real membership line and the rotating code from the server', async () => {
    const fetchMock = mockFetch({ ...asRole('member'), ...membership(active), ...PASS });
    renderApp('/member/pass');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'My entry pass' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('note')).not.toBeInTheDocument();
    const card = within(screen.getByRole('region', { name: 'Test' }));
    expect(await card.findByText('Gym · 3 months')).toBeInTheDocument();
    const code = await card.findByRole('img', { name: 'My entry pass' });
    expect(code.getAttribute('src')).toMatch(/^data:image\/svg\+xml;utf8,/);
    expect(card.getByText('Turn up your screen brightness at the desk.')).toBeInTheDocument();
    expect(screen.getByText(/The code changes every 30 seconds/)).toBeInTheDocument();
    expect(fetchMock.mock.calls.map(([u]) => String(u))).toContain('/api/members/me/pass');
    expect(screen.getByRole('link', { name: 'Go to Check in' })).toHaveAttribute(
      'href',
      '/member/check-in',
    );
  });

  it('says so when the owner has switched the pass off', async () => {
    mockFetch({
      ...asRole('member'),
      ...membership(active),
      'GET /api/members/me/pass': () => ({
        status: 404,
        body: { error: { code: 'pass_disabled', message: 'The member pass is not available' } },
      }),
    });
    renderApp('/member/pass');
    expect(
      await screen.findByText(
        'The entry pass is switched off at this gym. Use Check in to scan the desk screen.',
      ),
    ).toBeInTheDocument();
    expect(screen.queryByRole('img', { name: 'My entry pass' })).not.toBeInTheDocument();
  });

  it('opens with the preview flag off (it is real now)', async () => {
    vi.stubEnv('DEV', false);
    vi.stubEnv('VITE_PREVIEW_PAGES', '');
    mockFetch({ ...asRole('member'), ...membership(active), ...PASS });
    renderApp('/member/pass');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'My entry pass' }),
    ).toBeInTheDocument();
    vi.unstubAllEnvs();
  });

  it('says there is no active membership when there is none, and builds no outside link', async () => {
    mockFetch({ ...asRole('member'), ...membership(null), ...PASS });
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
