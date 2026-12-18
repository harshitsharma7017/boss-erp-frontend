import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { EXPENSE_CATEGORIES, type FinanceReport } from '@contract';
import { mockFetch } from '../../test/render';
import { authAs, renderFinance, type Handlers } from '../finance/financeTestKit';

// The month picker depends on today, so the clock is pinned: 18 December 2026, 15:30 in India.
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-18T10:00:00Z'));
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const MONTHS = ['2026-07', '2026-08', '2026-09', '2026-10', '2026-11', '2026-12'];
const income = [0, 0, 100000, 250000, 400000, 150000];
const spend = [6000000, 6000000, 13500000, 9300000, 12600000, 9400000];
const dues = [0, 0, 400000, 650000, 500000, 500000];

/** Every month a loss, like the seed: rent alone is more than the income. December is the current month. */
function report(over: Partial<FinanceReport> = {}, months = MONTHS): FinanceReport {
  const rows = months.map((month, i) => ({
    month,
    incomePaise: income[i]!,
    expensesPaise: spend[i]!,
    profitPaise: income[i]! - spend[i]!,
    billedPaise: income[i]! * 2,
    duesOutstandingPaise: dues[i]!,
    partial: month === '2026-12',
  }));
  const sum = (f: (r: (typeof rows)[number]) => number) => rows.reduce((a, r) => a + f(r), 0);
  return {
    from: months[0]!,
    to: months.at(-1)!,
    currentMonth: '2026-12',
    months: rows,
    byCategory: EXPENSE_CATEGORIES.map((category) => ({
      category,
      months: rows.map((r) => (category === 'rent' ? Math.min(6000000, r.expensesPaise) : 0)),
      totalPaise: category === 'rent' ? 6000000 * rows.length : 0,
    })),
    totals: {
      incomePaise: sum((r) => r.incomePaise),
      expensesPaise: sum((r) => r.expensesPaise),
      profitPaise: sum((r) => r.profitPaise),
      billedPaise: sum((r) => r.billedPaise),
      closingDuesPaise: rows.at(-1)!.duesOutstandingPaise,
    },
    ...over,
  };
}

const URL_6 = '/api/admin/analytics/finance?from=2026-07&to=2026-12';
const ok =
  (r = report()) =>
  () => ({ body: r });
const base = (extra: Handlers = {}): Handlers => ({
  ...authAs('owner'),
  [`GET ${URL_6}`]: ok(),
  ...extra,
});
/** The report has loaded once its month-by-month table is on screen. */
const ready = () => screen.findByRole('heading', { name: 'Month by month' });
const tableIn = async (name: string | RegExp) =>
  within(await screen.findByRole('region', { name })).getByRole('table');
const urls = (f: ReturnType<typeof mockFetch>) =>
  f.mock.calls.map(([u]) => String(u)).filter((u) => u.includes('/analytics/'));

describe('Reports, Finance tab (FIN-16 UI)', () => {
  it('asks for the last six months ending this month, and shows income, expenses, loss and what is owed', async () => {
    const f = mockFetch(base());
    renderFinance('/admin/reports');
    await ready();
    expect(urls(f)).toEqual([URL_6]);
    const stats = (label: string) =>
      screen.getAllByText(label).find((el) => el.parentElement?.className.includes('statHead'))!
        .parentElement!.parentElement!;
    expect(stats('Income')).toHaveTextContent('₹9,000');
    expect(stats('Expenses')).toHaveTextContent('₹5,68,000');
    // Every month is a loss: the total reads as a minus sign and the word Loss, not only colour.
    expect(stats('Profit or loss')).toHaveTextContent('-₹5,59,000');
    expect(stats('Profit or loss')).toHaveTextContent('Loss');
    // The dues are the last month's balance, labelled as such, and the current month is "so far".
    expect(stats('Owed today (December 2026 so far)')).toHaveTextContent('₹5,000');
  });

  it('draws two charts with spoken summaries, each pointing at the visible monthly table', async () => {
    mockFetch(base());
    renderFinance('/admin/reports');
    const bars = await screen.findByRole('img', {
      name: /^Income and expenses by month, July 2026 to December 2026/,
    });
    expect(bars).toHaveAccessibleName(
      /Income ₹9,000, expenses ₹5,68,000\. Spent more than earned in 6 of 6 months\./,
    );
    expect(bars).toHaveAttribute('aria-describedby', 'finance-months');
    const profit = screen.getByRole('img', { name: /^Profit or loss by month/ });
    expect(profit).toHaveAccessibleName(
      /Overall: loss of ₹5,59,000\. Latest month, December 2026 so far: loss of ₹92,500\./,
    );
    expect(profit.querySelector('text')).not.toBeNull();
    // The legend says Loss in words.
    expect(screen.getAllByText('Loss').length).toBeGreaterThan(1);
    expect(document.getElementById('finance-months')?.tagName).toBe('TABLE');
    // The axis names the month ("Jul"), puts the year under the first one, and says "so far" under December.
    const charts = [...document.querySelectorAll('svg')].filter((x) => x.querySelector('text.cat'));
    expect(charts).toHaveLength(2);
    for (const svg of charts) {
      expect([...svg.querySelectorAll('text.cat')].map((n) => n.textContent)).toEqual([
        'Jul',
        'Aug',
        'Sept',
        'Oct',
        'Nov',
        'Dec',
      ]);
      expect([...svg.querySelectorAll('text.note')].map((n) => n.textContent)).toEqual([
        '2026',
        'so far',
      ]);
    }
  });

  it('has a month-by-month table with profit or loss and dues straight after the month (a phone shows them first): Loss and so far in words, a total row, and the dues labelled as a closing balance', async () => {
    mockFetch(base());
    renderFinance('/admin/reports');
    const table = await tableIn(/Income, expenses, profit or loss, billed and amount owed/);
    expect(
      within(table)
        .getAllByRole('columnheader')
        .map((h) => h.textContent),
    ).toEqual(['Month', 'Profit or loss', 'Owed at month end', 'Income', 'Expenses', 'Billed']);
    const dec = within(table).getByRole('row', { name: /^December 2026\s*so far/ });
    expect(within(dec).getByText('so far')).toBeInTheDocument();
    expect(within(dec).getByText('-₹92,500')).toBeInTheDocument();
    expect(within(dec).getByText('Loss')).toBeInTheDocument();
    expect(within(dec).getByText('₹5,000')).toBeInTheDocument();
    const jul = within(table).getByRole('row', { name: /^July 2026/ });
    expect(within(jul).queryByText('so far')).toBeNull();
    expect(within(table).getAllByText('Loss')).toHaveLength(7); // 6 months and the total
    const total = within(table).getByRole('row', { name: /^Total/ });
    // Dues are not summed across months: the total row shows the closing balance, not a sum.
    expect(within(total).getByText('Closing: ₹5,000')).toBeInTheDocument();
    expect(screen.getByText(/not added up across months/)).toBeInTheDocument();
  });

  it('lists all seven expense categories by month, with a dash for none', async () => {
    mockFetch(base());
    renderFinance('/admin/reports');
    const table = await tableIn('Expenses by category for each month');
    const rows = within(table).getAllByRole('row').slice(1);
    expect(rows.map((r) => within(r).getAllByRole('rowheader')[0]?.textContent)).toEqual([
      'Rent',
      'Salaries',
      'Utilities',
      'Equipment',
      'Marketing',
      'Maintenance',
      'Other',
    ]);
    expect(within(rows[0]!).getAllByRole('cell')[0]).toHaveTextContent('₹3,60,000');
    expect(within(rows[1]!).getAllByRole('cell')[1]).toHaveTextContent('—');
  });

  it('shows a profit in words too, with no Loss anywhere', async () => {
    const months = ['2026-11', '2026-12'];
    const r = report({}, months);
    r.months = r.months.map((m) => ({
      ...m,
      incomePaise: 9000000,
      profitPaise: 9000000 - m.expensesPaise,
    }));
    const gain = r.months.map((m) => ({ ...m, expensesPaise: 1000000, profitPaise: 8000000 }));
    const f = mockFetch({
      ...authAs('owner'),
      '/x': ok(),
      'GET /api/admin/analytics/finance?from=2026-11&to=2026-12': ok({
        ...r,
        months: gain,
        totals: {
          ...r.totals,
          incomePaise: 18000000,
          expensesPaise: 2000000,
          profitPaise: 16000000,
        },
      }),
    });
    renderFinance('/admin/reports?from=2026-11&to=2026-12');
    await ready();
    expect(screen.getAllByText('₹1,60,000').length).toBeGreaterThan(0);
    expect(screen.getByText('Profit', { selector: 'span' })).toBeInTheDocument();
    expect(screen.queryByText('Loss')).toBeNull();
    expect(urls(f)).toEqual(['/api/admin/analytics/finance?from=2026-11&to=2026-12']);
  });

  it('changes the range from the pickers, never past this month', async () => {
    const f = mockFetch(
      base({
        'GET /api/admin/analytics/finance?from=2026-10&to=2026-12': ok(
          report({}, ['2026-10', '2026-11', '2026-12']),
        ),
      }),
    );
    renderFinance('/admin/reports');
    await ready();
    const to = screen.getByLabelText('To');
    expect(within(to).getAllByRole('option')[0]).toHaveTextContent('December 2026');
    expect(within(to).queryByRole('option', { name: 'January 2027' })).toBeNull();
    await userEvent.selectOptions(screen.getByLabelText('From'), '2026-10');
    await waitFor(() =>
      expect(urls(f)).toContain('/api/admin/analytics/finance?from=2026-10&to=2026-12'),
    );
    expect(screen.getByTestId('where')).toHaveTextContent('?from=2026-10&to=2026-12');
  });

  it('refuses a backwards range or one over 24 months without asking the API', async () => {
    const f = mockFetch(base());
    renderFinance('/admin/reports');
    await ready();
    await userEvent.selectOptions(screen.getByLabelText('To'), '2026-05');
    expect(await screen.findByRole('alert')).toHaveTextContent('at most 24 months');
    expect(screen.queryByRole('img')).toBeNull();
    await userEvent.selectOptions(screen.getByLabelText('To'), '2026-12');
    await userEvent.selectOptions(screen.getByLabelText('From'), '2024-12');
    expect(await screen.findByRole('alert')).toHaveTextContent('at most 24 months');
    expect(urls(f).filter((u) => u.includes('from=2024-12') || u.includes('to=2026-05'))).toEqual(
      [],
    );
  });

  it('uses the IST month for the default range', async () => {
    vi.setSystemTime(new Date('2026-12-31T20:00:00Z')); // 1 January 01:30 in India
    const f = mockFetch({
      ...authAs('owner'),
      'GET /api/admin/analytics/finance?from=2026-08&to=2027-01': ok(
        report({ currentMonth: '2027-01' }, [
          '2026-08',
          '2026-09',
          '2026-10',
          '2026-11',
          '2026-12',
          '2027-01',
        ]),
      ),
    });
    renderFinance('/admin/reports');
    await ready();
    expect(urls(f)).toEqual(['/api/admin/analytics/finance?from=2026-08&to=2027-01']);
  });

  it('says so, and shows no empty charts, when the months have no money in them', async () => {
    const empty = report();
    empty.months = empty.months.map((m) => ({
      ...m,
      incomePaise: 0,
      expensesPaise: 0,
      profitPaise: 0,
      billedPaise: 0,
      duesOutstandingPaise: 0,
    }));
    empty.totals = {
      incomePaise: 0,
      expensesPaise: 0,
      profitPaise: 0,
      billedPaise: 0,
      closingDuesPaise: 0,
    };
    mockFetch(base({ [`GET ${URL_6}`]: ok(empty) }));
    renderFinance('/admin/reports');
    expect(await screen.findByText('No income or expenses in these months.')).toBeInTheDocument();
    expect(screen.queryByRole('img')).toBeNull();
    expect(screen.getByText('Break-even')).toBeInTheDocument();
    expect(await tableIn(/Income, expenses/)).toBeInTheDocument();
  });

  it('offers a retry when the report cannot load', async () => {
    let calls = 0;
    mockFetch(
      base({
        [`GET ${URL_6}`]: () =>
          ++calls === 1 ? { status: 500, body: { error: { message: 'x' } } } : { body: report() },
      }),
    );
    renderFinance('/admin/reports');
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load the report');
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await ready();
  });

  it('shows the range message when the API refuses the range', async () => {
    mockFetch(
      base({
        [`GET ${URL_6}`]: () => ({
          status: 400,
          body: { error: { code: 'range_invalid', message: 'x' } },
        }),
      }),
    );
    renderFinance('/admin/reports');
    expect(await screen.findByRole('alert')).toHaveTextContent('at most 24 months');
  });
});
