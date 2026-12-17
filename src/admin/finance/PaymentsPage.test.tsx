import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { addDays, todayIst } from '../../lib/dates';
import { mockFetch } from '../../test/render';
import { authAs, payment, renderFinance, sent, type Handlers } from './financeTestKit';

afterEach(() => vi.unstubAllGlobals());

const today = todayIst();
const rows = [
  payment(),
  payment({
    id: 'pay2',
    receiptNo: 'BOSS/2026-27/000002',
    amountPaise: 250050,
    method: 'cash',
    reference: null,
    voided: true,
    voidReason: 'Typed twice',
  }),
];
const ledger = (payments = rows) => ({ body: { payments, totalPaise: 100000, nextCursor: null } });
const urls = (f: ReturnType<typeof mockFetch>) => f.mock.calls.map(([u]) => String(u));
const base = (role: 'owner' | 'admin', extra: Handlers = {}): Handlers => ({
  ...authAs(role),
  [`GET /api/admin/payments?from=${addDays(today, -29)}&to=${today}`]: () => ledger(),
  [`GET /api/admin/payments?from=${today}&to=${today}`]: () => ledger(),
  ...extra,
});

describe('Payments (FIN-05, FIN-06 UI)', () => {
  it('owner sees the last 30 days with a total, receipt links, VOID and Void buttons', async () => {
    const f = mockFetch(base('owner'));
    renderFinance('/admin/payments');
    expect(await screen.findByRole('link', { name: 'BOSS/2026-27/000001' })).toHaveAttribute(
      'href',
      '/admin/payments/pay1/receipt',
    );
    expect(urls(f)).toContain(`/api/admin/payments?from=${addDays(today, -29)}&to=${today}`);
    expect(screen.getByText('Total received')).toBeInTheDocument();
    const live = screen.getByRole('link', { name: 'BOSS/2026-27/000001' }).closest('tr')!;
    expect(within(live).getByText('₹1,000')).toBeInTheDocument();
    expect(
      within(live).getByRole('button', { name: 'Void receipt BOSS/2026-27/000001' }),
    ).toBeInTheDocument();
    const gone = screen.getByRole('link', { name: 'BOSS/2026-27/000002' }).closest('tr')!;
    expect(within(gone).getByText('Void')).toBeInTheDocument();
    expect(within(gone).getByText('₹2,500.50')).toBeInTheDocument();
    expect(within(gone).queryByRole('button')).toBeNull();
  });

  it("admin sees only today, titled Today's collections, with no Void", async () => {
    const f = mockFetch(base('admin'));
    renderFinance('/admin/payments');
    expect(await screen.findByRole('link', { name: 'BOSS/2026-27/000001' })).toBeInTheDocument();
    expect(urls(f).filter((u) => u.includes('/payments?'))).toEqual([
      `/api/admin/payments?from=${today}&to=${today}`,
    ]);
    expect(
      screen.getByRole('heading', { level: 1, name: "Today's collections" }),
    ).toBeInTheDocument();
    expect(screen.getByText('Collected today')).toBeInTheDocument();
    expect(screen.queryByLabelText('From')).toBeNull();
    expect(screen.queryByRole('button', { name: /Void/ })).toBeNull();
  });

  it('owner voids a payment from the ledger with a reason', async () => {
    const f = mockFetch(
      base('owner', {
        'POST /api/admin/payments/pay1/void': () => ({ body: { payment: payment() } }),
      }),
    );
    renderFinance('/admin/payments');
    await userEvent.click(
      await screen.findByRole('button', { name: 'Void receipt BOSS/2026-27/000001' }),
    );
    const sheet = await screen.findByRole('dialog', { name: 'Void payment' });
    await userEvent.type(within(sheet).getByLabelText('Reason'), 'Duplicate');
    await userEvent.click(within(sheet).getByRole('button', { name: 'Void' }));
    await waitFor(() => expect(sent(f, 'POST', '/api/admin/payments/pay1/void')).toHaveLength(1));
    expect(sent(f, 'POST', '/api/admin/payments/pay1/void')[0]).toEqual({ reason: 'Duplicate' });
  });

  it('refuses a range longer than a year without asking the API', async () => {
    const f = mockFetch(base('owner'));
    renderFinance('/admin/payments');
    await screen.findByRole('link', { name: 'BOSS/2026-27/000001' });
    const from = screen.getByLabelText('From');
    await userEvent.clear(from);
    await userEvent.type(from, addDays(today, -400));
    expect(await screen.findByRole('alert')).toHaveTextContent('at most a year');
    expect(urls(f).some((u) => u.includes(addDays(today, -400)))).toBe(false);
  });

  it('says when there are no payments', async () => {
    mockFetch(
      base('admin', { [`GET /api/admin/payments?from=${today}&to=${today}`]: () => ledger([]) }),
    );
    renderFinance('/admin/payments');
    expect(await screen.findByText('No payments today.')).toBeInTheDocument();
  });
});
