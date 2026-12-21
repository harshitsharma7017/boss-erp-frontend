import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { LeadsReport, SalesReport } from '@contract';
import { mockFetch } from '../../test/render';
import { authAs, renderFinance, type Handlers } from '../finance/financeTestKit';

// 18 December 2026, 15:30 in India; the month picker and "so far" depend on it.
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-18T10:00:00Z'));
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const MONTHS = ['2026-07', '2026-08', '2026-09', '2026-10', '2026-11', '2026-12'];
const SALES_URL = '/api/admin/analytics/sales?from=2026-07&to=2026-12';
const LEADS_URL = '/api/admin/analytics/leads?from=2026-07&to=2026-12';
const FINANCE_URL = '/api/admin/analytics/finance?from=2026-07&to=2026-12';

const sold = [
  [0, 0, 0, 0],
  [0, 1, 400000, 0],
  [1, 1, 3200000, 0],
  [0, 0, 0, 0],
  [2, 0, 1450000, 50000],
  [0, 0, 0, 0],
] as const;
const conv: SalesReport['conversion'] = MONTHS.map((month) => ({
  month,
  ended: 0,
  toYear: 0,
  toOther: 0,
  notRenewed: 0,
  pending: 0,
  rate: null,
  partial: month === '2026-12',
}));
conv[2] = { ...conv[2]!, ended: 1, toYear: 1, rate: 1 };
conv[4] = { ...conv[4]!, ended: 1, notRenewed: 1, pending: 0, rate: 0 };

function sales(over: Partial<SalesReport> = {}): SalesReport {
  return {
    from: '2026-07',
    to: '2026-12',
    currentMonth: '2026-12',
    months: MONTHS.map((month, i) => ({
      month,
      newCount: sold[i]![0],
      renewalCount: sold[i]![1],
      billedPaise: sold[i]![2],
      discountPaise: sold[i]![3],
      partial: month === '2026-12',
    })),
    offers: [
      {
        offerId: 'o2',
        name: 'Flat ₹500 off annual',
        count: 1,
        grossPaise: 1200000,
        discountPaise: 50000,
        netPaise: 1150000,
        collectedPaise: 1150000,
      },
      {
        offerId: null,
        name: 'No offer',
        count: 4,
        grossPaise: 3900000,
        discountPaise: 0,
        netPaise: 3900000,
        collectedPaise: 3400000,
      },
    ],
    conversion: conv,
    totals: {
      newCount: 3,
      renewalCount: 2,
      billedPaise: 5050000,
      discountPaise: 50000,
      conversion: { ended: 2, toYear: 1, rate: 0.5 },
    },
    ...over,
  };
}

const bySource = (o: Partial<LeadsReport['months'][number]['bySource']> = {}) => ({
  walk_in: 0,
  phone: 0,
  referral: 0,
  social: 0,
  other: 0,
  meta_ads: 0,
  website: 0,
  ai_call: 0,
  ...o,
});
function leads(over: Partial<LeadsReport> = {}): LeadsReport {
  const base = {
    metaEnrolled: 0,
    partial: false,
  };
  return {
    from: '2026-07',
    to: '2026-12',
    currentMonth: '2026-12',
    dataSources: { leads: 'staff_entry_and_csv_import', spend: 'owner_expenses', synced: false },
    months: [
      ...['2026-07', '2026-08', '2026-09', '2026-10'].map((month) => ({
        ...base,
        month,
        bySource: bySource(),
        totalLeads: 0,
        metaLeads: 0,
        metaSpendPaise: 0,
        cplPaise: null,
        cplReason: 'no_leads' as const,
      })),
      {
        ...base,
        month: '2026-11',
        bySource: bySource({ walk_in: 1, social: 1, meta_ads: 3 }),
        totalLeads: 5,
        metaLeads: 3,
        metaSpendPaise: 2300000,
        cplPaise: 766667,
        cplReason: null,
      },
      {
        ...base,
        month: '2026-12',
        partial: true,
        bySource: bySource({ walk_in: 2, phone: 1, referral: 1, meta_ads: 1 }),
        totalLeads: 5,
        metaLeads: 1,
        metaSpendPaise: 1200000,
        cplPaise: 1200000,
        cplReason: null,
      },
    ],
    campaigns: [
      {
        campaign: 'New Year Transformation',
        leads: 3,
        enrolled: 0,
        spendPaise: 2700000,
        cplPaise: 900000,
        cplReason: null,
      },
      {
        campaign: 'Pilates Launch',
        leads: 1,
        enrolled: 0,
        spendPaise: 800000,
        cplPaise: 800000,
        cplReason: null,
      },
    ],
    unassignedSpendPaise: 0,
    unassignedLeads: 0,
    totals: {
      metaLeads: 4,
      metaEnrolled: 0,
      metaSpendPaise: 3500000,
      cplPaise: 875000,
      cplReason: null,
    },
    ...over,
  };
}

const base = (extra: Handlers = {}): Handlers => ({
  ...authAs('owner'),
  [`GET ${SALES_URL}`]: () => ({ body: sales() }),
  [`GET ${LEADS_URL}`]: () => ({ body: leads() }),
  ...extra,
});
const region = async (name: string | RegExp) => within(await screen.findByRole('region', { name }));
const stat = (label: string) =>
  screen.getAllByText(label).find((el) => el.parentElement?.className.includes('statHead'))!
    .parentElement!.parentElement!;
const urls = (f: ReturnType<typeof mockFetch>) =>
  f.mock.calls.map(([u]) => String(u)).filter((u) => u.includes('/analytics/'));

describe('Reports tabs', () => {
  it('has Finance, Sales and Leads; Finance is the default and the tab is in the address', async () => {
    const f = mockFetch(base({ [`GET ${FINANCE_URL}`]: () => ({ status: 500, body: {} }) }));
    renderFinance('/admin/reports');
    const tabs = screen.getByRole('tablist', { name: 'Reports' });
    expect(
      within(tabs)
        .getAllByRole('tab')
        .map((t) => t.textContent),
    ).toEqual(['Finance', 'Sales', 'Leads']);
    expect(within(tabs).getByRole('tab', { name: 'Finance' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
    await userEvent.click(within(tabs).getByRole('tab', { name: 'Sales' }));
    expect(screen.getByTestId('where')).toHaveTextContent('?tab=sales');
    expect(screen.getByRole('tabpanel')).toHaveAttribute('aria-labelledby', 'reports-tab-sales');
    await screen.findByText('Result of each offer');
    expect(urls(f)).toContain(SALES_URL);
    await userEvent.click(within(tabs).getByRole('tab', { name: 'Finance' }));
    expect(screen.getByTestId('where')).not.toHaveTextContent('tab=');
  });

  it('keeps the chosen months when switching tabs', async () => {
    const f = mockFetch(
      base({
        'GET /api/admin/analytics/leads?from=2026-10&to=2026-12': () => ({
          body: leads({ from: '2026-10', to: '2026-12', months: leads().months.slice(3) }),
        }),
      }),
    );
    renderFinance('/admin/reports?tab=sales&from=2026-10&to=2026-12');
    await userEvent.click(await screen.findByRole('tab', { name: 'Leads' }));
    await screen.findByText('Meta ads by month');
    expect(urls(f)).toContain('/api/admin/analytics/leads?from=2026-10&to=2026-12');
    expect(screen.getByTestId('where')).toHaveTextContent('tab=leads');
  });
});

describe('Sales tab (ANA-04, ANA-05, ANA-06 UI)', () => {
  it('shows the sales, the conversion rate, billed and discounts at the top', async () => {
    mockFetch(base());
    renderFinance('/admin/reports?tab=sales');
    await screen.findByText('Result of each offer');
    expect(stat('3-month to 1-year')).toHaveTextContent('50%');
    expect(stat('3-month to 1-year')).toHaveTextContent('1 of 2 ended');
    expect(stat('Memberships sold')).toHaveTextContent('5');
    expect(stat('Billed')).toHaveTextContent('₹50,500');
    expect(stat('Discounts given')).toHaveTextContent('₹500');
  });

  it('draws the sales by month as counts, with a spoken summary and the visible table beside it', async () => {
    mockFetch(base());
    renderFinance('/admin/reports?tab=sales');
    const chart = await screen.findByRole('img', {
      name: /^Memberships sold by month, July 2026 to December 2026/,
    });
    expect(chart).toHaveAccessibleName(/3 new and 2 renewals, ₹50,500 billed\./);
    expect(chart).toHaveAttribute('aria-describedby', 'sales-months');
    expect(document.getElementById('sales-months')?.tagName).toBe('TABLE');
    const svg = chart.querySelector('svg')!;
    // Whole-number ticks on a count axis.
    const ticks = [...svg.querySelectorAll('text.tick')].map((n) => n.textContent);
    expect(ticks.length).toBeGreaterThan(1);
    expect(ticks.every((x) => /^\d+$/.test(x ?? ''))).toBe(true);
    const table = (await region(/New memberships, renewals, billed and discounts/)).getByRole(
      'table',
    );
    const dec = within(table).getByRole('row', { name: /^December 2026\s*so far/ });
    expect(within(dec).getByText('so far')).toBeInTheDocument();
    const nov = within(table).getByRole('row', { name: /^November 2026/ });
    expect(within(nov).getByText('₹14,500')).toBeInTheDocument();
    expect(within(nov).getByText('₹500')).toBeInTheDocument();
  });

  it('lists each offer and a No offer row in our own words', async () => {
    mockFetch(base());
    renderFinance('/admin/reports?tab=sales');
    const offers = (
      await region(/Memberships sold, discount, net price and money collected/)
    ).getByRole('table');
    const rows = within(offers).getAllByRole('row').slice(1);
    expect(within(rows[0]!).getByRole('rowheader')).toHaveTextContent('Flat ₹500 off annual');
    expect(
      within(rows[0]!)
        .getAllByRole('cell')
        .map((c) => c.textContent),
    ).toEqual([
      '1',
      '₹11,500', // net
      '₹11,500', // collected
      '₹500', // discount
      '₹12,000', // before discount
    ]);
    expect(within(rows[1]!).getByRole('rowheader')).toHaveTextContent('No offer');
    expect(within(rows[1]!).getAllByRole('cell')[0]).toHaveTextContent('4');
    expect(within(rows[1]!).getAllByRole('cell')[2]).toHaveTextContent('₹34,000');
    expect(
      screen.getByText(/Collected is what has been paid on those memberships so far/),
    ).toBeInTheDocument();
  });

  it('explains the conversion rule in one line and shows "none ended" in words, never 0%', async () => {
    mockFetch(base());
    renderFinance('/admin/reports?tab=sales');
    expect(
      await screen.findByText(
        /Of the 3-month memberships that ended in each month, how many renewed into 12 months or more\./,
      ),
    ).toBeInTheDocument();
    expect(screen.getByText(/can still renew\. Past months can rise later/)).toBeInTheDocument();
    const table = (
      await region(/3-month memberships that ended and what they renewed into/)
    ).getByRole('table');
    expect(
      within(table)
        .getAllByRole('columnheader')
        .map((h) => h.textContent),
    ).toEqual([
      'Month',
      'Moved to 1 year',
      'Ended',
      'To 12 months or more',
      'To a shorter plan',
      'Not renewed',
      'Can still renew',
    ]);
    const jul = within(table).getByRole('row', { name: /^July 2026/ });
    expect(jul).toHaveTextContent('— None ended');
    expect(jul).not.toHaveTextContent('0%');
    const sep = within(table).getByRole('row', { name: /^September 2026/ });
    expect(sep).toHaveTextContent('100%');
    expect(sep).toHaveTextContent('1 of 1 ended');
    // A month where one ended and none renewed is a real 0%, said as such.
    const nov = within(table).getByRole('row', { name: /^November 2026/ });
    expect(nov).toHaveTextContent('0%');
    expect(nov).toHaveTextContent('0 of 1 ended');
    // Only the current month is "so far".
    expect(
      within(within(table).getByRole('row', { name: /^December 2026/ })).getByText('so far'),
    ).toBeInTheDocument();
    expect(within(table).getAllByText('so far')).toHaveLength(1);
    const total = within(table).getByRole('row', { name: /^Total/ });
    expect(total).toHaveTextContent('50%');
  });

  it('shows the whole-range conversion as a dash with words when nothing ended', async () => {
    mockFetch(
      base({
        [`GET ${SALES_URL}`]: () => ({
          body: sales({
            conversion: conv.map((c) => ({ ...c, ended: 0, toYear: 0, rate: null })),
            totals: { ...sales().totals, conversion: { ended: 0, toYear: 0, rate: null } },
          }),
        }),
      }),
    );
    renderFinance('/admin/reports?tab=sales');
    await screen.findByText('Result of each offer');
    expect(stat('3-month to 1-year')).toHaveTextContent('—');
    expect(stat('3-month to 1-year')).toHaveTextContent('None ended');
    expect(stat('3-month to 1-year')).not.toHaveTextContent('0%');
  });

  it('says so, and draws no empty chart or offer table, when nothing was sold', async () => {
    const none = sales();
    none.months = none.months.map((m) => ({
      ...m,
      newCount: 0,
      renewalCount: 0,
      billedPaise: 0,
      discountPaise: 0,
    }));
    none.offers = [
      {
        offerId: null,
        name: 'No offer',
        count: 0,
        grossPaise: 0,
        discountPaise: 0,
        netPaise: 0,
        collectedPaise: 0,
      },
    ];
    none.totals = {
      ...none.totals,
      newCount: 0,
      renewalCount: 0,
      billedPaise: 0,
      discountPaise: 0,
    };
    mockFetch(base({ [`GET ${SALES_URL}`]: () => ({ body: none }) }));
    renderFinance('/admin/reports?tab=sales');
    expect((await screen.findAllByText('No memberships were sold in these months.')).length).toBe(
      2,
    );
    expect(screen.queryByRole('img')).toBeNull();
  });

  it('offers a retry when the sales report cannot load', async () => {
    let n = 0;
    mockFetch(
      base({
        [`GET ${SALES_URL}`]: () => (++n === 1 ? { status: 500, body: {} } : { body: sales() }),
      }),
    );
    renderFinance('/admin/reports?tab=sales');
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load the sales report');
    await userEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await screen.findByText('Result of each offer');
  });
});

describe('Leads tab (ANA-09 UI)', () => {
  it('says plainly that nothing is synced from Meta, and where leads and spend come from', async () => {
    mockFetch(base());
    renderFinance('/admin/reports?tab=leads');
    const note = await region('Leads');
    expect(note.getByText('Not synced from Meta')).toBeInTheDocument();
    expect(
      note.getByText(/Lead Ads CSV that staff upload on the Inquiries page/),
    ).toBeInTheDocument();
    expect(note.getByText(/Spend comes from expenses tagged Meta ads/)).toBeInTheDocument();
    expect(note.getByRole('link', { name: 'Open Inquiries' })).toHaveAttribute(
      'href',
      '/admin/inquiries',
    );
    expect(document.body).not.toHaveTextContent(/\blive\b|real-time/i);
  });

  it('shows cost per lead first, with leads, spend and enrolled', async () => {
    mockFetch(base());
    renderFinance('/admin/reports?tab=leads');
    await screen.findByText('Meta ads by month');
    expect(stat('Cost per lead')).toHaveTextContent('₹8,750');
    expect(stat('Meta ads leads')).toHaveTextContent('4');
    expect(stat('Meta ads spend')).toHaveTextContent('₹35,000');
    expect(stat('Meta ads leads enrolled')).toHaveTextContent('0');
  });

  it('shows cost per lead by month, with the reason in words when there is none', async () => {
    mockFetch(base());
    renderFinance('/admin/reports?tab=leads');
    const table = (
      await region(/Meta ads leads, enrolled, spend and cost per lead for each month/)
    ).getByRole('table');
    const nov = within(table).getByRole('row', { name: /^November 2026/ });
    expect(within(nov).getByText('₹7,666.67')).toBeInTheDocument();
    expect(within(nov).getByText('₹23,000')).toBeInTheDocument();
    const dec = within(table).getByRole('row', { name: /^December 2026\s*so far/ });
    expect(within(dec).getByText('₹12,000', { selector: 'td' })).toBeInTheDocument();
    expect(within(table).getByRole('row', { name: /^July 2026/ })).toHaveTextContent(
      '— No leads yet',
    );
    expect(within(table).getAllByText('so far')).toHaveLength(1);
  });

  it('says "No spend entered" when there are leads but no spend', async () => {
    const r = leads();
    r.months[4] = { ...r.months[4]!, metaSpendPaise: 0, cplPaise: null, cplReason: 'no_spend' };
    r.totals = { ...r.totals, metaSpendPaise: 0, cplPaise: null, cplReason: 'no_spend' };
    mockFetch(base({ [`GET ${LEADS_URL}`]: () => ({ body: r }) }));
    renderFinance('/admin/reports?tab=leads');
    await screen.findByText('Meta ads by month');
    expect(stat('Cost per lead')).toHaveTextContent('—');
    expect(stat('Cost per lead')).toHaveTextContent('No spend entered');
    const table = (await region(/Meta ads leads, enrolled, spend and cost per lead/)).getByRole(
      'table',
    );
    expect(within(table).getByRole('row', { name: /^November 2026/ })).toHaveTextContent(
      '— No spend entered',
    );
  });

  it('lists the campaigns with cost per lead, and the spend and leads with no campaign', async () => {
    const r = leads({ unassignedSpendPaise: 150000, unassignedLeads: 2 });
    mockFetch(base({ [`GET ${LEADS_URL}`]: () => ({ body: r }) }));
    renderFinance('/admin/reports?tab=leads');
    const table = (await region(/for each campaign over the months shown/)).getByRole('table');
    const ny = within(table).getByRole('row', { name: /^New Year Transformation/ });
    expect(
      within(ny)
        .getAllByRole('cell')
        .map((c) => c.textContent),
    ).toEqual(['₹9,000', '3', '0', '₹27,000']);
    expect(within(table).getByRole('row', { name: /^Pilates Launch/ })).toHaveTextContent('₹8,000');
    expect(
      screen.getByText('Spend with no campaign: ₹1,500. Leads with no campaign: 2.'),
    ).toBeInTheDocument();
  });

  it('shows the leads by source for each month, with phone as a count', async () => {
    mockFetch(base());
    renderFinance('/admin/reports?tab=leads');
    const table = (await region('Leads from each source for each month')).getByRole('table');
    expect(
      within(table)
        .getAllByRole('columnheader')
        .map((h) => h.textContent),
    ).toEqual([
      'Month',
      'All leads',
      'Walk-in',
      'Phone',
      'Referral',
      'Social media',
      'Other',
      'Meta ads',
      'Website',
      'AI receptionist',
    ]);
    const dec = within(table).getByRole('row', { name: /^December 2026/ });
    expect(
      within(dec)
        .getAllByRole('cell')
        .map((c) => c.textContent),
    ).toEqual(['5', '2', '1', '1', '0', '0', '1', '0', '0']);
    const chart = screen.getByRole('img', { name: /^Leads by month, July 2026 to December 2026/ });
    expect(chart).toHaveAccessibleName(/10 leads in all, 4 from Meta ads\./);
    expect(chart).toHaveAttribute('aria-describedby', 'leads-source-months');
  });

  it('says so when there are no leads or spend, and draws no chart', async () => {
    const r = leads();
    r.months = r.months.map((m) => ({
      ...m,
      bySource: bySource(),
      totalLeads: 0,
      metaLeads: 0,
      metaSpendPaise: 0,
      cplPaise: null,
      cplReason: 'no_leads' as const,
    }));
    r.campaigns = [];
    r.totals = {
      metaLeads: 0,
      metaEnrolled: 0,
      metaSpendPaise: 0,
      cplPaise: null,
      cplReason: 'no_leads',
    };
    mockFetch(base({ [`GET ${LEADS_URL}`]: () => ({ body: r }) }));
    renderFinance('/admin/reports?tab=leads');
    expect(
      await screen.findByText('No leads or Meta ads spend in these months.'),
    ).toBeInTheDocument();
    expect(screen.getByText('No Meta ads campaigns in these months.')).toBeInTheDocument();
    expect(screen.queryByRole('img')).toBeNull();
    await waitFor(() => expect(stat('Cost per lead')).toHaveTextContent('No leads yet'));
  });
});
