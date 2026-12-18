import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mockFetch } from '../../test/render';
import { authAs, expense, renderFinance, sent, type Handlers } from './financeTestKit';

// The month picker depends on today, so the clock is pinned: 18 December 2026, 15:30 in India.
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-18T10:00:00Z'));
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const page = (expenses = [expense()], totalPaise = 6000000) => ({
  body: { expenses, totalPaise, nextCursor: null },
});
const urls = (f: ReturnType<typeof mockFetch>) => f.mock.calls.map(([u]) => String(u));
const base = (extra: Handlers = {}): Handlers => ({
  ...authAs('owner'),
  'GET /api/admin/expenses?month=2026-12': () =>
    page(
      [
        expense(),
        expense({
          id: 'ex2',
          date: '2026-12-05',
          category: 'marketing',
          amountPaise: 1200000,
          channel: 'meta_ads',
          campaign: 'New Year Transformation',
          note: 'Boosted posts',
        }),
        expense({
          id: 'ex3',
          date: '2026-12-04',
          category: 'utilities',
          amountPaise: 450050,
          voided: true,
          voidReason: 'Entered twice',
        }),
      ],
      7200000,
    ),
  ...extra,
});

describe('Expenses (FIN-14 UI)', () => {
  it('lists this month with the total, the marketing channel and campaign, and a voided row marked Void', async () => {
    const f = mockFetch(base());
    renderFinance('/admin/expenses');
    expect(await screen.findByText('Boosted posts')).toBeInTheDocument();
    expect(urls(f)).toContain('/api/admin/expenses?month=2026-12');
    expect(screen.getByRole('time')).toHaveTextContent('December 2026');
    expect(screen.getByText('Spent in December 2026')).toBeInTheDocument();
    expect(screen.getByText('₹72,000')).toBeInTheDocument();
    const market = screen.getByText('Boosted posts').closest('tr')!;
    expect(within(market).getByText('Marketing')).toBeInTheDocument();
    expect(within(market).getByText('Meta ads · New Year Transformation')).toBeInTheDocument();
    expect(within(market).getByText('₹12,000')).toBeInTheDocument();
    const gone = screen.getByText('Voided: Entered twice').closest('tr')!;
    expect(within(gone).getByText('Void')).toBeInTheDocument();
    expect(within(gone).getByText('₹4,500.50')).toBeInTheDocument();
    expect(within(gone).queryByRole('button')).toBeNull();
    expect(
      within(market).getByRole('button', {
        name: 'Void Marketing expense of ₹12,000 on Sat 5 Dec',
      }),
    ).toBeInTheDocument();
  });

  it('follows the IST month, not the UTC one', async () => {
    vi.setSystemTime(new Date('2026-12-31T20:00:00Z')); // 1 January 01:30 in India
    const f = mockFetch({
      ...authAs('owner'),
      'GET /api/admin/expenses?month=2027-01': () => page([], 0),
    });
    renderFinance('/admin/expenses');
    expect(await screen.findByText('No expenses recorded for this month.')).toBeInTheDocument();
    expect(urls(f)).toContain('/api/admin/expenses?month=2027-01');
    expect(screen.getByRole('time')).toHaveTextContent('January 2027');
  });

  it('steps back to earlier months, and cannot go past the current one', async () => {
    const f = mockFetch(
      base({
        'GET /api/admin/expenses?month=2026-11': () => page([expense({ date: '2026-11-01' })]),
      }),
    );
    renderFinance('/admin/expenses');
    await screen.findByText('Boosted posts');
    const next = screen.getByRole('button', { name: 'Next month' });
    expect(next).toBeDisabled();
    await userEvent.click(screen.getByRole('button', { name: 'Previous month' }));
    await waitFor(() => expect(urls(f)).toContain('/api/admin/expenses?month=2026-11'));
    expect(screen.getByRole('time')).toHaveTextContent('November 2026');
    expect(screen.getByTestId('where')).toHaveTextContent('/admin/expenses?month=2026-11');
    expect(screen.getByRole('button', { name: 'Next month' })).toBeEnabled();
  });

  it('ignores a month in the future in the address', async () => {
    const f = mockFetch(base());
    renderFinance('/admin/expenses?month=2027-05');
    await screen.findByText('Boosted posts');
    expect(urls(f).filter((u) => u.includes('/expenses?'))).toEqual([
      '/api/admin/expenses?month=2026-12',
    ]);
  });

  it('filters by category and says so in the total', async () => {
    const f = mockFetch(
      base({
        'GET /api/admin/expenses?month=2026-12&category=marketing': () =>
          page(
            [
              expense({
                id: 'ex2',
                category: 'marketing',
                channel: 'meta_ads',
                amountPaise: 1200000,
              }),
            ],
            1200000,
          ),
      }),
    );
    renderFinance('/admin/expenses');
    await screen.findByText('Boosted posts');
    await userEvent.selectOptions(screen.getByLabelText('Category'), 'marketing');
    await waitFor(() =>
      expect(urls(f)).toContain('/api/admin/expenses?month=2026-12&category=marketing'),
    );
    expect(await screen.findByText('Spent in December 2026 on Marketing')).toBeInTheDocument();
  });

  it('adds a rent expense: paise, a client id, no channel and no campaign', async () => {
    const f = mockFetch(
      base({
        'POST /api/admin/expenses': () => ({
          status: 201,
          body: { expense: expense({ id: 'new', date: '2026-12-18' }) },
        }),
      }),
    );
    renderFinance('/admin/expenses');
    await userEvent.click(await screen.findByRole('button', { name: 'Add expense' }));
    const sheet = await screen.findByRole('dialog', { name: 'Add expense' });
    expect(within(sheet).getByLabelText('Date')).toHaveValue('2026-12-18');
    expect(within(sheet).queryByLabelText('Channel')).toBeNull();
    await userEvent.type(within(sheet).getByLabelText('Amount'), '60000.50');
    await userEvent.type(within(sheet).getByLabelText('Note (optional)'), 'December rent');
    await userEvent.click(within(sheet).getByRole('button', { name: 'Save expense' }));
    await waitFor(() => expect(sent(f, 'POST', '/api/admin/expenses')).toHaveLength(1));
    expect(sent(f, 'POST', '/api/admin/expenses')[0]).toEqual({
      clientId: expect.stringMatching(/^[0-9a-f-]{36}$/),
      date: '2026-12-18',
      category: 'rent',
      amountPaise: 6000050,
      note: 'December rent',
    });
    expect(await screen.findByRole('status')).toHaveTextContent('Expense added.');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('Marketing reveals Channel and Campaign (with the campaigns on screen), and a channel is required', async () => {
    const f = mockFetch(
      base({
        'POST /api/admin/expenses': () => ({
          status: 201,
          body: { expense: expense({ id: 'new', category: 'marketing', date: '2026-12-18' }) },
        }),
      }),
    );
    renderFinance('/admin/expenses');
    await userEvent.click(await screen.findByRole('button', { name: 'Add expense' }));
    const sheet = await screen.findByRole('dialog', { name: 'Add expense' });
    await userEvent.selectOptions(within(sheet).getByLabelText('Category'), 'marketing');
    expect(sheet.querySelector('datalist#exp-campaigns option')).toHaveAttribute(
      'value',
      'New Year Transformation',
    );
    await userEvent.type(within(sheet).getByLabelText('Amount'), '8000');
    await userEvent.click(within(sheet).getByRole('button', { name: 'Save expense' }));
    expect(await within(sheet).findByRole('alert')).toHaveTextContent(
      'Choose where the marketing money went.',
    );
    expect(sent(f, 'POST', '/api/admin/expenses')).toHaveLength(0);
    await userEvent.selectOptions(within(sheet).getByLabelText('Channel'), 'meta_ads');
    await userEvent.type(within(sheet).getByLabelText('Campaign (optional)'), 'Pilates Launch');
    await userEvent.click(within(sheet).getByRole('button', { name: 'Save expense' }));
    await waitFor(() => expect(sent(f, 'POST', '/api/admin/expenses')).toHaveLength(1));
    expect(sent(f, 'POST', '/api/admin/expenses')[0]).toMatchObject({
      category: 'marketing',
      amountPaise: 800000,
      channel: 'meta_ads',
      campaign: 'Pilates Launch',
    });
  });

  it('refuses a missing amount without asking the API', async () => {
    const f = mockFetch(base());
    renderFinance('/admin/expenses');
    await userEvent.click(await screen.findByRole('button', { name: 'Add expense' }));
    const sheet = await screen.findByRole('dialog', { name: 'Add expense' });
    await userEvent.click(within(sheet).getByRole('button', { name: 'Save expense' }));
    expect(await within(sheet).findByRole('alert')).toHaveTextContent('Enter an amount in rupees');
    expect(sent(f, 'POST', '/api/admin/expenses')).toHaveLength(0);
  });

  it('shows the month the new expense landed in', async () => {
    const f = mockFetch(
      base({
        'POST /api/admin/expenses': () => ({
          status: 201,
          body: { expense: expense({ id: 'old', date: '2026-11-30' }) },
        }),
        'GET /api/admin/expenses?month=2026-11': () =>
          page([expense({ id: 'old', date: '2026-11-30' })]),
      }),
    );
    renderFinance('/admin/expenses');
    await userEvent.click(await screen.findByRole('button', { name: 'Add expense' }));
    const sheet = await screen.findByRole('dialog', { name: 'Add expense' });
    const date = within(sheet).getByLabelText('Date');
    await userEvent.clear(date);
    await userEvent.type(date, '2026-11-30');
    await userEvent.type(within(sheet).getByLabelText('Amount'), '100');
    await userEvent.click(within(sheet).getByRole('button', { name: 'Save expense' }));
    await waitFor(() => expect(urls(f)).toContain('/api/admin/expenses?month=2026-11'));
    expect(screen.getByRole('time')).toHaveTextContent('November 2026');
  });

  it('shows the API reason for a refused channel, and a retry keeps the client id', async () => {
    let calls = 0;
    const f = mockFetch(
      base({
        'POST /api/admin/expenses': () =>
          ++calls === 1
            ? { status: 400, body: { error: { code: 'channel_not_allowed', message: 'x' } } }
            : { status: 201, body: { expense: expense({ id: 'new', date: '2026-12-18' }) } },
      }),
    );
    renderFinance('/admin/expenses');
    await userEvent.click(await screen.findByRole('button', { name: 'Add expense' }));
    const sheet = await screen.findByRole('dialog', { name: 'Add expense' });
    await userEvent.type(within(sheet).getByLabelText('Amount'), '100');
    await userEvent.click(within(sheet).getByRole('button', { name: 'Save expense' }));
    expect(await within(sheet).findByRole('alert')).toHaveTextContent(
      'only be set on a Marketing expense',
    );
    await userEvent.click(within(sheet).getByRole('button', { name: 'Save expense' }));
    await waitFor(() => expect(sent(f, 'POST', '/api/admin/expenses')).toHaveLength(2));
    const [a, b] = sent(f, 'POST', '/api/admin/expenses');
    expect(a.clientId).toBe(b.clientId);
  });

  it('voids an expense with a reason, and the row asks again for nothing else', async () => {
    const f = mockFetch(
      base({
        'POST /api/admin/expenses/ex2/void': () => ({
          body: { expense: expense({ id: 'ex2', voided: true }) },
        }),
      }),
    );
    renderFinance('/admin/expenses');
    await userEvent.click(
      await screen.findByRole('button', { name: 'Void Marketing expense of ₹12,000 on Sat 5 Dec' }),
    );
    const sheet = await screen.findByRole('dialog', { name: 'Void expense' });
    await userEvent.click(within(sheet).getByRole('button', { name: 'Void' }));
    expect(await within(sheet).findByRole('alert')).toHaveTextContent('Enter a reason.');
    await userEvent.type(within(sheet).getByLabelText('Reason'), 'Duplicate');
    await userEvent.click(within(sheet).getByRole('button', { name: 'Void' }));
    await waitFor(() => expect(sent(f, 'POST', '/api/admin/expenses/ex2/void')).toHaveLength(1));
    expect(sent(f, 'POST', '/api/admin/expenses/ex2/void')[0]).toEqual({ reason: 'Duplicate' });
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('says when a month has none, and offers a retry when it cannot load', async () => {
    mockFetch({
      ...authAs('owner'),
      'GET /api/admin/expenses?month=2026-12': () => ({
        status: 500,
        body: { error: { message: 'x' } },
      }),
    });
    renderFinance('/admin/expenses');
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load this');
    expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument();
  });
});
