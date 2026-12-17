import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { MemberDetail } from '@contract';
import { mockFetch } from '../../test/render';
import {
  ME,
  authAs,
  membership,
  payment,
  catalog,
  renderFinance,
  sent,
  type Handlers,
} from './financeTestKit';

afterEach(() => vi.unstubAllGlobals());

const old = membership({
  id: 'ms0',
  startDate: '2026-11-10',
  endDate: '2026-12-09',
  state: 'expired',
  daysLeft: -8,
  paidPaise: 150000,
  balancePaise: 0,
  renewedById: 'ms1',
});
const voided = membership({
  id: 'msv',
  voided: true,
  state: 'void',
  voidReason: 'Sold by mistake',
  paidPaise: 0,
  balancePaise: 0,
  startDate: '2026-10-01',
  endDate: '2026-10-31',
});
const detail = (over: Partial<MemberDetail> = {}): MemberDetail => ({
  member: {
    id: 'u1',
    firstName: 'Aarav',
    email: 'aarav@boss.local',
    phone: '+919000000010',
    status: 'active',
  },
  memberships: [membership({ previousMembershipId: 'ms0' }), old, voided],
  payments: [
    payment(),
    payment({
      id: 'pay0',
      receiptNo: 'BOSS/2026-27/000000',
      voided: true,
      voidReason: 'Typed twice',
    }),
  ],
  assignments: [
    {
      trainer: ME.owner,
      membershipId: 'ms0',
      from: '2026-11-10',
      to: '2026-12-10',
      reason: 'membership_start',
    },
    {
      trainer: { id: 't1', firstName: 'Rahul', role: 'trainer' },
      membershipId: 'ms1',
      from: '2026-12-10',
      to: null,
      reason: 'reassigned',
    },
  ],
  suggestedStart: '2027-01-10',
  ...over,
});

const base = (role: 'owner' | 'admin', d = detail(), extra: Handlers = {}): Handlers => ({
  ...authAs(role),
  'GET /api/admin/members/u1': () => ({ body: d }),
  'GET /api/admin/catalog': () => ({ body: catalog() }),
  'GET /api/users': () => ({
    body: { users: [{ id: 't1', firstName: 'Rahul', role: 'trainer', status: 'active' }] },
  }),
  ...extra,
});

describe('Member detail (FIN-07, FIN-09 UI)', () => {
  it('shows the phone as a tel link, the current membership and the chain', async () => {
    mockFetch(base('admin'));
    renderFinance('/admin/members/u1');
    expect(await screen.findByRole('link', { name: '+91 90000 00010' })).toHaveAttribute(
      'href',
      'tel:+919000000010',
    );
    expect(screen.getByText('aarav@boss.local')).toBeInTheDocument();
    const current = screen.getByRole('region', { name: 'Current membership' });
    expect(within(current).getByText('Gym · 1 month')).toBeInTheDocument();
    expect(within(current).getByText('Owes ₹500')).toBeInTheDocument();
    expect(within(current).getByText('Morning floor 06:00-10:00')).toBeInTheDocument();
    const history = screen.getByRole('region', { name: 'Membership history' });
    expect(within(history).getByText(/Renewed from the membership that ended/)).toBeInTheDocument();
    expect(within(history).getByText('Voided: Sold by mistake')).toBeInTheDocument();
    const trainers = screen.getByRole('region', { name: 'Trainer history' });
    expect(within(trainers).getByText(/Changed/)).toBeInTheDocument();
    expect(within(trainers).getByText(/now/)).toBeInTheDocument();
  });

  it('admin can renew, take payment and change, but not void', async () => {
    mockFetch(base('admin'));
    renderFinance('/admin/members/u1');
    await screen.findByRole('region', { name: 'Current membership' });
    expect(screen.getByRole('button', { name: 'Renew' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Record payment' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Change trainer or batch' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Void/ })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Record existing membership' })).toBeNull();
  });

  it('lists payments with receipt links, a VOID badge and the reason', async () => {
    mockFetch(base('admin'));
    renderFinance('/admin/members/u1');
    const list = await screen.findByRole('region', { name: 'Payments' });
    expect(within(list).getByRole('link', { name: /BOSS\/2026-27\/000001/ })).toHaveAttribute(
      'href',
      '/admin/payments/pay1/receipt',
    );
    expect(within(list).getByText('Void')).toBeInTheDocument();
    expect(within(list).getByText('Voided: Typed twice')).toBeInTheDocument();
    expect(within(list).queryByRole('button', { name: /Void payment/ })).toBeNull();
  });

  it('owner voids a payment with a reason, and the list is reloaded', async () => {
    let voidedNow = false;
    const f = mockFetch(
      base('owner', detail(), {
        'GET /api/admin/members/u1': () => ({
          body: voidedNow
            ? detail({ payments: [payment({ voided: true, voidReason: 'Wrong member' })] })
            : detail(),
        }),
        'POST /api/admin/payments/pay1/void': () => {
          voidedNow = true;
          return { body: { payment: payment(), membership: membership() } };
        },
      }),
    );
    renderFinance('/admin/members/u1');
    const list = await screen.findByRole('region', { name: 'Payments' });
    await userEvent.click(within(list).getByRole('button', { name: 'Void payment' }));
    const sheet = await screen.findByRole('dialog', { name: 'Void payment' });
    await userEvent.click(within(sheet).getByRole('button', { name: 'Void' }));
    expect(await within(sheet).findByRole('alert')).toHaveTextContent('Enter a reason');
    await userEvent.type(within(sheet).getByLabelText('Reason'), 'Wrong member');
    await userEvent.click(within(sheet).getByRole('button', { name: 'Void' }));
    await waitFor(() => expect(sent(f, 'POST', '/api/admin/payments/pay1/void')).toHaveLength(1));
    expect(sent(f, 'POST', '/api/admin/payments/pay1/void')[0]).toEqual({ reason: 'Wrong member' });
    expect(await screen.findByText('Receipt BOSS/2026-27/000001 voided.')).toBeInTheDocument();
    await waitFor(() => expect(screen.getByText('Voided: Wrong member')).toBeInTheDocument());
  });

  it('voiding a membership that has payments shows what to do first', async () => {
    mockFetch(
      base('owner', detail(), {
        'POST /api/admin/memberships/ms1/void': () => ({
          status: 409,
          body: { error: { code: 'has_payments', message: 'x' } },
        }),
      }),
    );
    renderFinance('/admin/members/u1');
    await userEvent.click(await screen.findByRole('button', { name: 'Void membership' }));
    const sheet = await screen.findByRole('dialog', { name: 'Void membership' });
    await userEvent.type(within(sheet).getByLabelText('Reason'), 'Left the gym');
    await userEvent.click(within(sheet).getByRole('button', { name: 'Void' }));
    expect(await within(sheet).findByRole('alert')).toHaveTextContent('Void its payments first');
  });

  it('records a payment and shows the receipt number', async () => {
    const f = mockFetch(
      base('admin', detail(), {
        'POST /api/admin/memberships/ms1/payments': () => ({
          status: 201,
          body: {
            payment: payment({ receiptNo: 'BOSS/2026-27/000007' }),
            membership: membership(),
          },
        }),
      }),
    );
    renderFinance('/admin/members/u1');
    await userEvent.click(await screen.findByRole('button', { name: 'Record payment' }));
    const sheet = await screen.findByRole('dialog', { name: 'Record payment for Aarav' });
    await userEvent.click(within(sheet).getByRole('button', { name: 'Record payment' }));
    expect(
      await screen.findByText('Payment recorded. Receipt BOSS/2026-27/000007.'),
    ).toBeInTheDocument();
    expect(sent(f, 'POST', '/api/admin/memberships/ms1/payments')[0]).toMatchObject({
      amountPaise: 50000,
    });
  });

  it('renewing starts on the suggested date, and an over-limit warning links to Add trainer', async () => {
    const f = mockFetch(
      base('admin', detail(), {
        'POST /api/admin/memberships': () => ({
          status: 201,
          body: { membership: membership({ id: 'ms9' }), warnings: ['trainer_over_limit'] },
        }),
      }),
    );
    renderFinance('/admin/members/u1');
    await userEvent.click(await screen.findByRole('button', { name: 'Renew' }));
    const sheet = await screen.findByRole('dialog', { name: 'Renew membership for Aarav' });
    expect(within(sheet).getByLabelText('Starts on')).toHaveValue('2027-01-10');
    await within(sheet).findByRole('option', { name: 'Rahul' });
    await userEvent.click(within(sheet).getByRole('button', { name: 'Save membership' }));
    expect(
      await screen.findByText(/Rahul now has more clients than the limit/),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Add trainer' })).toHaveAttribute(
      'href',
      '/admin/users?add=trainer',
    );
    expect(sent(f, 'POST', '/api/admin/memberships')[0]).toMatchObject({
      previousMembershipId: 'ms1',
      startDate: '2027-01-10',
    });
  });

  it('a member with no membership can be started; only the owner records an existing one', async () => {
    mockFetch(base('owner', detail({ memberships: [], payments: [], assignments: [] })));
    renderFinance('/admin/members/u1');
    expect(await screen.findByText('This member has no membership yet.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Start membership' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Record existing membership' })).toBeInTheDocument();
  });

  it('says so when the member does not exist', async () => {
    mockFetch({
      ...authAs('admin'),
      'GET /api/admin/members/u1': () => ({
        status: 404,
        body: { error: { code: 'member_not_found', message: 'x' } },
      }),
    });
    renderFinance('/admin/members/u1');
    expect(await screen.findByRole('alert')).toHaveTextContent('no longer exists');
  });
});
