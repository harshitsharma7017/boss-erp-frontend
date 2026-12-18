import { screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { MyMembership, MyMembershipItem, MyPayments, Receipt } from '@contract';
import { asRole, mockFetch, renderApp } from '../../../test/render';

afterEach(() => vi.unstubAllGlobals());

const item = (over: Partial<MyMembershipItem> = {}): MyMembershipItem => ({
  id: 'ms1',
  plan: { name: '3 months', modeName: 'Pilates', durationMonths: 3 },
  startDate: '2026-12-01',
  endDate: '2027-02-28',
  state: 'active',
  renewal: null,
  daysLeft: 73,
  batchLabel: 'Pilates 7 AM 07:00-08:00',
  trainer: { firstName: 'Neha' },
  offer: null,
  feePaise: 800000,
  discountPaise: 0,
  pricePaise: 800000,
  paidPaise: 500000,
  balancePaise: 300000,
  soldOn: '2026-12-01',
  ...over,
});
const mine = (over: Partial<MyMembership> = {}): MyMembership => ({
  current: item(),
  upcoming: null,
  history: [],
  trainer: { firstName: 'Neha' },
  batchLabel: 'Pilates 7 AM 07:00-08:00',
  ...over,
});
const pays = (): MyPayments => ({
  payments: [
    {
      id: 'pay2',
      receiptNo: 'BOSS/2026-27/000002',
      amountPaise: 500000,
      method: 'upi',
      reference: null,
      receivedOn: '2026-12-02',
      planName: '3 months',
      voided: false,
    },
    {
      id: 'pay1',
      receiptNo: 'BOSS/2026-27/000001',
      amountPaise: 100000,
      method: 'cash',
      reference: null,
      receivedOn: '2026-12-01',
      planName: '3 months',
      voided: true,
    },
  ],
});
const handlers = (m: MyMembership, extra = {}) => ({
  ...asRole('member'),
  'GET /api/members/me/membership': () => ({ body: m }),
  'GET /api/members/me/payments': () => ({ body: pays() }),
  ...extra,
});

describe('Member membership page (FIN-08 UI)', () => {
  it('shows the plan, batch, trainer first name, dates, balance and pay-at-desk text', async () => {
    mockFetch(handlers(mine()));
    renderApp('/member/membership');
    const card = (await screen.findByRole('region', { name: 'Current membership' })) as HTMLElement;
    expect(within(card).getByText('Pilates · 3 months')).toBeInTheDocument();
    expect(within(card).getByText('Active')).toBeInTheDocument();
    expect(within(card).getByText('Pilates 7 AM 07:00-08:00')).toBeInTheDocument();
    expect(within(card).getByText('Neha')).toBeInTheDocument();
    expect(within(card).getByText('73 days left')).toBeInTheDocument();
    expect(within(card).getByText('₹3,000')).toBeInTheDocument();
    expect(within(card).getByText('Pay the balance at the front desk.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /pay/i })).toBeNull();
  });

  it('shows the renewal state the server computed, in words', async () => {
    mockFetch(handlers(mine({ current: item({ renewal: 'due', daysLeft: 4, balancePaise: 0 }) })));
    renderApp('/member/membership');
    const note = await screen.findByText(
      /Your membership ends on .* \(4 days left\)\. Renew at the front desk\./,
    );
    expect(note).toHaveAttribute('role', 'status');
    expect(screen.getByText('Due')).toBeInTheDocument();
    expect(screen.queryByText('Pay the balance at the front desk.')).toBeNull();
  });

  it('shows the overdue notice after the end date, with no money in it (FIN-13)', async () => {
    mockFetch(
      handlers(
        mine({
          current: item({ state: 'expired', renewal: 'overdue', daysLeft: -2, balancePaise: 0 }),
        }),
      ),
    );
    renderApp('/member/membership');
    const note = await screen.findByText(/Your membership ended on .*\. Renew at the front desk\./);
    expect(note).toHaveAttribute('role', 'status');
    expect(note.textContent).not.toMatch(/₹/);
  });

  it('says so when there is no active membership, and lists upcoming and earlier plans', async () => {
    mockFetch(
      handlers(
        mine({
          current: null,
          upcoming: item({ id: 'ms3', state: 'upcoming', startDate: '2027-03-01' }),
          history: [
            item({
              id: 'ms0',
              state: 'expired',
              plan: { name: '1 month', modeName: 'Gym', durationMonths: 1 },
            }),
          ],
        }),
      ),
    );
    renderApp('/member/membership');
    expect(await screen.findByText(/no active membership/i)).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Starts next' })).toBeInTheDocument();
    const hist = screen.getByRole('region', { name: 'Earlier memberships' });
    expect(within(hist).getByText('Gym · 1 month')).toBeInTheDocument();
  });

  it('lists the member payments with receipt links and marks voided ones', async () => {
    mockFetch(handlers(mine()));
    renderApp('/member/membership');
    const list = await screen.findByRole('region', { name: 'Payments' });
    const link = await within(list).findByRole('link', { name: 'BOSS/2026-27/000002' });
    expect(link).toHaveAttribute('href', '/member/payments/pay2/receipt');
    const voided = within(list).getByRole('link', { name: 'BOSS/2026-27/000001' }).closest('li')!;
    expect(within(voided).getByText('Void')).toBeInTheDocument();
  });

  it('opens a receipt from the member endpoint, with Back to Membership', async () => {
    const receipt: Receipt = {
      receiptNo: 'BOSS/2026-27/000002',
      receivedOn: '2026-12-02',
      amountPaise: 500000,
      method: 'upi',
      reference: null,
      member: { firstName: 'Test' },
      plan: { name: '3 months', modeName: 'Pilates' },
      period: { startDate: '2026-12-01', endDate: '2027-02-28' },
      pricePaise: 800000,
      paidToDatePaise: 500000,
      balancePaise: 300000,
      recordedBy: { firstName: 'Priya' },
      voided: false,
    };
    const f = mockFetch({
      ...asRole('member'),
      'GET /api/members/me/payments/pay2/receipt': () => ({ body: receipt }),
    });
    renderApp('/member/payments/pay2/receipt');
    const article = await screen.findByRole('article', { name: 'Payment receipt' });
    expect(within(article).getByText('BOSS/2026-27/000002')).toBeInTheDocument();
    expect(f.mock.calls.some(([u]) => String(u).includes('/admin/'))).toBe(false);
    expect(screen.getByRole('link', { name: /back/i })).toHaveAttribute(
      'href',
      '/member/membership',
    );
  });

  it('the Profile membership line is real and links to Membership', async () => {
    mockFetch({
      ...handlers(mine()),
      'GET /api/members/me/preferences': () => ({ body: { rankingOptOut: false } }),
    });
    renderApp('/member/profile');
    const link = await screen.findByRole('link', { name: 'Pilates · 3 months' });
    expect(link).toHaveAttribute('href', '/member/membership');
    expect(screen.queryByText('Gold · Gym')).toBeNull();
  });

  it('the Profile says No active membership when there is none', async () => {
    mockFetch({
      ...handlers(mine({ current: null })),
      'GET /api/members/me/preferences': () => ({ body: { rankingOptOut: false } }),
    });
    renderApp('/member/profile');
    expect(await screen.findByRole('link', { name: 'No active membership' })).toBeInTheDocument();
  });
});
