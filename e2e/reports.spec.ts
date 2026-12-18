import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { apiLogin, loginPage, todayIst } from './api';

// Finance report and expenses (phase C) on the scratch stack. The seed has 19 expenses from July to December (one
// voided) and every seeded month is a loss. The expenses test adds one expense and voids it again, so the totals end
// where they began, but it leaves a voided row behind (the spec still repeats; re-seed to start clean).
// Sales, Leads and the Meta CSV import (phase D) repeat without a re-seed too: the import test uses made-up
// numbers and names that are new every run, files dated more than a year back (so they stay out of the
// default six-month report), and deletes its leads at the end.
test.describe.configure({ mode: 'serial' });

interface Report {
  months: {
    month: string;
    incomePaise: number;
    expensesPaise: number;
    profitPaise: number;
    duesOutstandingPaise: number;
    partial: boolean;
  }[];
  totals: { profitPaise: number; closingDuesPaise: number };
}

/** Same grouping as the app: "₹1,20,000", and "-₹78,000" for a loss. */
const inr = (paise: number) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: paise % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(paise / 100);

const noSideScroll = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);

async function ownerReport(baseURL: string): Promise<Report> {
  const owner = await apiLogin(baseURL, 'owner@boss.local');
  try {
    const today = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
    }).format(new Date());
    const [y, m] = today.split('-').map(Number) as [number, number];
    const index = y * 12 + (m - 1) - 5;
    const from = `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, '0')}`;
    return await owner.get<Report>(`/admin/analytics/finance?from=${from}&to=${today}`);
  } finally {
    await owner.dispose();
  }
}

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  test('the owner opens Reports from the menu and reads income, expenses, loss and dues by month', async ({
    page,
    baseURL,
  }) => {
    const report = await ownerReport(baseURL!);
    await loginPage(page, 'owner@boss.local');
    await page.getByRole('button', { name: 'Menu' }).click();
    await page
      .getByRole('dialog', { name: 'Menu' })
      .getByRole('link', { name: 'Reports', exact: true })
      .click();
    await expect(page).toHaveURL(/\/admin\/reports$/);
    await expect(page.getByRole('heading', { name: 'Month by month' })).toBeVisible();

    // The chart is an image with a spoken summary, and the table is its alternative.
    const bars = page.getByRole('img', { name: /^Income and expenses by month/ });
    await expect(bars).toBeVisible();
    await expect(page.getByRole('img', { name: /^Profit or loss by month/ })).toHaveAccessibleName(
      /Overall: loss of/,
    );
    await expect(bars).toHaveAttribute('aria-describedby', 'finance-months');

    // Every month in the table matches the API, with a minus sign and the word Loss for a loss.
    const rows = page.locator('#finance-months tbody tr');
    await expect(rows).toHaveCount(report.months.length);
    for (const [i, m] of report.months.entries()) {
      const row = rows.nth(i);
      await expect(row).toContainText(inr(m.incomePaise));
      await expect(row).toContainText(inr(m.expensesPaise));
      await expect(row).toContainText(inr(m.profitPaise));
      await expect(row).toContainText(inr(m.duesOutstandingPaise));
      if (m.profitPaise < 0) await expect(row).toContainText('Loss');
      if (m.partial) await expect(row).toContainText('so far');
      else await expect(row).not.toContainText('so far');
    }
    // Dues are a closing balance and are not added up.
    await expect(page.locator('#finance-months tfoot')).toContainText(
      `Closing: ${inr(report.totals.closingDuesPaise)}`,
    );
    await expect(page.getByText('Owed today (')).toBeVisible();
    expect(await noSideScroll(page)).toBe(true);

    // The range follows the pickers and the address.
    await page.getByLabel('From', { exact: true }).selectOption({ index: 2 });
    await expect(page).toHaveURL(/from=\d{4}-\d{2}&to=\d{4}-\d{2}/);
    await expect(rows).toHaveCount(3);
    await page.getByLabel('From', { exact: true }).selectOption({ index: 0 });
    await page.getByLabel('To', { exact: true }).selectOption({ index: 5 });
    await expect(page.getByRole('alert')).toContainText('at most 24 months');
  });

  test('admin, trainer and member cannot open Reports or Expenses and see no link to them', async ({
    page,
  }) => {
    // Every page load waits out the 3 s boot splash, and this opens twelve pages and three sessions.
    test.setTimeout(180_000);
    for (const [email, home] of [
      ['admin@boss.local', /\/admin\/overview$/],
      ['rahul@boss.local', /\/trainer\/overview$/],
      ['aarav@boss.local', /\/member\/home$/],
    ] as const) {
      await page.context().clearCookies();
      await loginPage(page, email);
      for (const path of [
        '/admin/reports',
        '/admin/reports?tab=sales',
        '/admin/reports?tab=leads',
        '/admin/expenses',
      ]) {
        await page.goto(path);
        await expect(page).toHaveURL(home);
      }
      await page.getByRole('button', { name: 'Menu' }).click();
      const menu = page.getByRole('dialog', { name: 'Menu' });
      await expect(menu.getByRole('link', { name: 'Reports', exact: true })).toHaveCount(0);
      await expect(menu.getByRole('link', { name: 'Expenses', exact: true })).toHaveCount(0);
    }
  });

  test('the owner records a marketing expense, sees it in the report, and voids it', async ({
    page,
    baseURL,
  }) => {
    const before = await ownerReport(baseURL!);
    const thisMonth = before.months.at(-1)!;
    const amount = 12_345; // paise-free rupees: ₹12,345
    await loginPage(page, 'owner@boss.local');
    await page.goto('/admin/expenses');
    await expect(page.getByText(/^Spent in /)).toBeVisible();
    // The seed's marketing rows carry their channel and campaign.
    await expect(page.getByText('Meta ads · New Year Transformation')).toBeVisible();

    await page.getByRole('button', { name: 'Add expense' }).click();
    const sheet = page.getByRole('dialog', { name: 'Add expense' });
    await sheet.getByLabel('Category').selectOption({ label: 'Marketing' });
    await sheet.getByLabel('Amount').fill(String(amount));
    await sheet.getByRole('button', { name: 'Save expense' }).click();
    await expect(sheet.getByRole('alert')).toContainText('Choose where the marketing money went.');
    await sheet.getByLabel('Channel').selectOption({ label: 'Meta ads' });
    await sheet.getByLabel('Campaign (optional)').fill('E2E Campaign');
    await sheet.getByLabel('Note (optional)').fill('e2e note');
    await sheet.getByRole('button', { name: 'Save expense' }).click();
    await expect(page.getByRole('status').filter({ hasText: 'Expense added.' })).toBeVisible();
    // Earlier runs leave voided rows with the same campaign; the live one still has a Void button.
    const row = page
      .getByRole('listitem')
      .filter({ hasText: 'E2E Campaign' })
      .filter({ has: page.getByRole('button', { name: /^Void Marketing expense/ }) })
      .first();
    await expect(row).toContainText('Meta ads · E2E Campaign');
    await expect(row).toContainText('e2e note');
    await expect(row).toContainText(inr(amount * 100));
    expect(await noSideScroll(page)).toBe(true);

    // The report moves by exactly that amount.
    await page.goto('/admin/reports');
    const latest = page.locator('#finance-months tbody tr').last();
    await expect(latest).toContainText(inr(thisMonth.expensesPaise + amount * 100));

    // Void it with a reason: the row stays, marked Void, and the report returns to where it was.
    await page.goto('/admin/expenses');
    await page
      .getByRole('button', { name: /^Void Marketing expense of ₹12,345 on / })
      .first()
      .click();
    const voidSheet = page.getByRole('dialog', { name: 'Void expense' });
    await voidSheet.getByLabel('Reason').fill('e2e cleanup');
    await voidSheet.getByRole('button', { name: 'Void', exact: true }).click();
    await expect(voidSheet).toBeHidden();
    const voided = page.getByRole('listitem').filter({ hasText: 'Voided: e2e cleanup' }).first();
    await expect(voided).toContainText('Void');
    await page.goto('/admin/reports');
    await expect(page.locator('#finance-months tbody tr').last()).toContainText(
      inr(thisMonth.expensesPaise),
    );
  });
});

test.describe('on a desktop', () => {
  test.use({ viewport: { width: 1280, height: 900 } });

  test('the owner sees both charts and the tables at full width, in the sidebar', async ({
    page,
  }) => {
    await loginPage(page, 'owner@boss.local');
    await page.goto('/admin/overview');
    await page
      .getByRole('navigation', { name: 'Primary' })
      .getByRole('link', { name: 'Reports', exact: true })
      .click();
    await expect(page.getByRole('img', { name: /^Income and expenses by month/ })).toBeVisible();
    await expect(page.getByRole('img', { name: /^Profit or loss by month/ })).toBeVisible();
    await expect(
      page.getByRole('region', { name: 'Expenses by category for each month' }),
    ).toBeVisible();
    const rent = page.getByRole('row', { name: /^Rent/ });
    await expect(rent).toContainText('₹60,000');
    expect(await noSideScroll(page)).toBe(true);
  });
});

// ---- Phase D: Sales, Leads and the Meta Lead Ads CSV import ---------------------------------------------------

interface SalesApi {
  totals: {
    newCount: number;
    renewalCount: number;
    billedPaise: number;
    conversion: { rate: number | null; ended: number; toYear: number };
  };
  offers: {
    offerId: string | null;
    name: string;
    count: number;
    netPaise: number;
    collectedPaise: number;
  }[];
  conversion: { month: string; ended: number; rate: number | null; partial: boolean }[];
}
interface LeadsApi {
  dataSources: { synced: boolean };
  months: {
    month: string;
    metaLeads: number;
    metaSpendPaise: number;
    cplPaise: number | null;
    cplReason: string | null;
    partial: boolean;
  }[];
  campaigns: { campaign: string; leads: number; spendPaise: number; cplPaise: number | null }[];
  totals: { metaLeads: number; metaSpendPaise: number; cplPaise: number | null };
}

function ownerRange(): { from: string; to: string } {
  const to = todayIst().slice(0, 7);
  const [y, m] = to.split('-').map(Number) as [number, number];
  const index = y * 12 + (m - 1) - 5;
  return { from: `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, '0')}`, to };
}

async function ownerGet<T>(baseURL: string, kind: 'sales' | 'leads'): Promise<T> {
  const owner = await apiLogin(baseURL, 'owner@boss.local');
  try {
    const { from, to } = ownerRange();
    return await owner.get<T>(`/admin/analytics/${kind}?from=${from}&to=${to}`);
  } finally {
    await owner.dispose();
  }
}

const percent = (rate: number) => `${Math.round(rate * 100)}%`;

/** Opens Reports on a tab and waits for it to load. */
async function openTab(page: Page, tab: 'Sales' | 'Leads', ready: string) {
  await page.goto('/admin/reports');
  await page.getByRole('tab', { name: tab }).click();
  await expect(page).toHaveURL(new RegExp(`tab=${tab.toLowerCase()}`));
  await expect(page.getByRole('heading', { name: ready })).toBeVisible();
}

test.describe('Sales and Leads on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  test('the owner reads sales, each offer and the 3-month to 1-year conversion, with the rate in view (ANA-04, ANA-05, ANA-06)', async ({
    page,
    baseURL,
  }) => {
    const sales = await ownerGet<SalesApi>(baseURL!, 'sales');
    await loginPage(page, 'owner@boss.local');
    await openTab(page, 'Sales', 'Result of each offer');
    expect(await noSideScroll(page)).toBe(true);

    // The key figure is the first card, and it is on screen without scrolling sideways.
    const stat = page.locator('[class*="stat"]').filter({ hasText: '3-month to 1-year' }).first();
    const { rate, ended, toYear } = sales.totals.conversion;
    await expect(stat).toContainText(rate === null ? '—' : percent(rate));
    await expect(stat).toContainText(rate === null ? 'None ended' : `${toYear} of ${ended} ended`);
    const box = (await stat.boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(390);

    // Sales chart in words, and its table.
    const chart = page.getByRole('img', { name: /^Memberships sold by month/ });
    await expect(chart).toHaveAccessibleName(
      new RegExp(`${sales.totals.newCount} new and ${sales.totals.renewalCount} renewals`),
    );
    await expect(chart).toHaveAttribute('aria-describedby', 'sales-months');

    // Each offer, and a No offer row, as the API reports them.
    const offers = page.getByRole('region', { name: /Memberships sold, discount, net price/ });
    for (const o of sales.offers.filter((x) => x.count > 0)) {
      const row = offers.getByRole('row', {
        name: new RegExp(`^${o.offerId === null ? 'No offer' : o.name.replace(/[₹.]/g, '\\$&')}`),
      });
      await expect(row).toContainText(inr(o.netPaise));
      await expect(row).toContainText(inr(o.collectedPaise));
    }

    // The conversion rule is on the page, and a month where nothing ended says so in words.
    await expect(
      page.getByText(/Of the 3-month memberships that ended in each month/),
    ).toBeVisible();
    const conversion = page.getByRole('region', {
      name: /3-month memberships that ended and what they renewed into/,
    });
    for (const c of sales.conversion) {
      const row = conversion.getByRole('row', { name: new RegExp(`^${monthName(c.month)}`) });
      await expect(row).toContainText(c.rate === null ? '— None ended' : percent(c.rate));
      if (c.rate === null) await expect(row).not.toContainText('0%');
    }
    // On a phone the month and the rate share the first screen of the table.
    const rateHead = conversion.getByRole('columnheader', { name: 'Moved to 1 year' });
    const head = (await rateHead.boundingBox())!;
    expect(head.x + head.width).toBeLessThanOrEqual(390);
    expect(await noSideScroll(page)).toBe(true);
  });

  test('the owner reads Meta leads, spend and cost per lead, and is told it is not synced (ANA-09)', async ({
    page,
    baseURL,
  }) => {
    const leads = await ownerGet<LeadsApi>(baseURL!, 'leads');
    expect(leads.dataSources.synced).toBe(false);
    await loginPage(page, 'owner@boss.local');
    await openTab(page, 'Leads', 'Meta ads by month');
    await expect(page.getByText('Not synced from Meta')).toBeVisible();
    await expect(
      page.getByText(/Lead Ads CSV that staff upload on the Inquiries page/),
    ).toBeVisible();

    // Cost per lead is the first card and is in view.
    const stat = page.locator('[class*="stat"]').filter({ hasText: 'Cost per lead' }).first();
    const total = leads.totals.cplPaise;
    await expect(stat).toContainText(total === null ? '—' : inr(total));
    const box = (await stat.boundingBox())!;
    expect(box.x + box.width).toBeLessThanOrEqual(390);

    // Every month matches the API: cost per lead, or a dash and the reason in words.
    const months = page.getByRole('region', {
      name: /Meta ads leads, enrolled, spend and cost per lead for each month/,
    });
    for (const m of leads.months) {
      const row = months.getByRole('row', { name: new RegExp(`^${monthName(m.month)}`) });
      await expect(row).toContainText(inr(m.metaSpendPaise));
      if (m.cplPaise !== null) await expect(row).toContainText(inr(m.cplPaise));
      else
        await expect(row).toContainText(
          m.cplReason === 'no_spend' ? 'No spend entered' : 'No leads yet',
        );
    }
    // The seed: last month 3 leads, spend ₹23,000, ₹7,666.67 each; this month 1 lead and ₹12,000.
    await expect(months).toContainText('₹7,666.67');
    await expect(months).toContainText('₹23,000');
    await expect(months).toContainText('₹12,000');
    const campaigns = page.getByRole('region', { name: /for each campaign over the months shown/ });
    await expect(campaigns.getByRole('row', { name: /^New Year Transformation/ })).toContainText(
      '₹9,000',
    );
    await expect(campaigns.getByRole('row', { name: /^Pilates Launch/ })).toContainText('₹8,000');
    await expect(
      page.getByText(/Spend with no campaign: .* Leads with no campaign: \d+\./),
    ).toBeVisible();
    expect(await noSideScroll(page)).toBe(true);
  });

  test('admin imports a Meta Lead Ads CSV: dry run, then import, and the leads are Due today (ANA-08)', async ({
    page,
    baseURL,
  }) => {
    test.setTimeout(120_000);
    const token = Math.random().toString(36).slice(2, 8);
    const csv = freshCsv(token);
    await loginPage(page, 'admin@boss.local');
    try {
      await page.goto('/admin/inquiries?view=open');
      await page.getByRole('button', { name: 'Import Meta leads' }).click();
      const sheet = page.getByRole('dialog', { name: 'Import Meta leads' });
      await expect(sheet).toContainText('Nothing is synced from Meta.');
      const file = sheet.getByLabel('Lead Ads CSV file');

      // A fixture with a bit of everything is only ever checked, never imported.
      await file.setInputFiles(
        path.join(import.meta.dirname, 'fixtures', 'meta-leads-preview.csv'),
      );
      const counts = sheet.getByRole('region', {
        name: 'The rows of the file, by what happens to each',
      });
      const cell = (label: string) =>
        counts.getByRole('row', { name: new RegExp(`^${label}`) }).getByRole('cell');
      await expect(cell('Rows in the file')).toHaveText('8');
      await expect(cell('New leads to add')).toHaveText('3');
      await expect(cell('Already imported before')).toHaveText('1');
      await expect(cell('Already an open inquiry')).toHaveText('1');
      await expect(cell('Already a member')).toHaveText('1');
      await expect(cell('Skipped \\(removed earlier\\)')).toHaveText('0');
      await expect(cell('Rows with problems')).toHaveText('2');
      await expect(sheet.getByText('Row 6: no name')).toBeVisible();
      await expect(sheet.getByText('Row 7: not a valid Indian mobile number')).toBeVisible();
      await expect(sheet.getByRole('status')).toContainText(
        'File checked. 3 new leads can be added.',
      );
      // Nothing from the file is echoed back.
      await expect(sheet).not.toContainText('Fixture Lead');
      await expect(sheet).not.toContainText('9000100031');
      expect(await noSideScroll(page)).toBe(true);

      // A file without a phone column is refused in words.
      await file.setInputFiles(
        path.join(import.meta.dirname, 'fixtures', 'meta-leads-missing-phone.csv'),
      );
      await expect(sheet.getByRole('alert')).toContainText('The file has no phone number column');
      await expect(sheet.getByRole('button', { name: /^Import new leads/ })).toBeDisabled();

      // The real file: three new leads.
      await file.setInputFiles({
        name: 'leads.csv',
        mimeType: 'text/csv',
        buffer: Buffer.from(csv),
      });
      await expect(sheet.getByRole('button', { name: 'Import new leads (3)' })).toBeEnabled();
      await sheet.getByRole('button', { name: 'Import new leads (3)' }).click();
      await expect(sheet).toBeHidden();

      // The Due list, with the import said in words, and the three leads in it.
      await expect(page).toHaveURL(/\/admin\/inquiries$/);
      await expect(
        page.getByRole('status').filter({ hasText: '3 leads added. They are in Due today.' }),
      ).toBeVisible();
      await expect(page.getByRole('tab', { name: 'Due' })).toHaveAttribute('aria-selected', 'true');
      for (const letter of ['A', 'B', 'C']) {
        await expect(page.getByRole('link', { name: `E2E Meta ${token} ${letter}` })).toBeVisible();
      }
      const lead = page
        .getByRole('link', { name: `E2E Meta ${token} A` })
        .locator('xpath=ancestor::li[1]');
      await expect(lead).toContainText('Meta ads');
      await expect(lead).toContainText('Pilates Launch');
      await expect(lead).toContainText('Today');
      expect(await noSideScroll(page)).toBe(true);
      // The button the sheet came from has focus again.
      await expect(page.getByRole('button', { name: 'Import Meta leads' })).toBeFocused();

      // Importing the same file again adds nothing: every lead is a known one.
      await page.getByRole('button', { name: 'Import Meta leads' }).click();
      await sheet
        .getByLabel('Lead Ads CSV file')
        .setInputFiles({ name: 'leads.csv', mimeType: 'text/csv', buffer: Buffer.from(csv) });
      await expect(sheet.getByRole('status')).toContainText('There is nothing new to add.');
      await expect(sheet.getByRole('button', { name: /^Import new leads/ })).toBeDisabled();
    } finally {
      await removeLeads(baseURL!, token);
    }
  });
});

test.describe('Sales and Leads on a desktop', () => {
  test.use({ viewport: { width: 1280, height: 900 } });

  test('the owner sees the Sales and Leads tabs at full width without sideways scrolling', async ({
    page,
  }) => {
    await loginPage(page, 'owner@boss.local');
    await openTab(page, 'Sales', 'Result of each offer');
    await expect(page.getByRole('img', { name: /^Memberships sold by month/ })).toBeVisible();
    expect(await noSideScroll(page)).toBe(true);
    await page.getByRole('tab', { name: 'Leads' }).click();
    await expect(page.getByRole('heading', { name: 'Meta ads by month' })).toBeVisible();
    await expect(page.getByRole('img', { name: /^Leads by month/ })).toBeVisible();
    // The range carries across tabs.
    await page.getByLabel('From', { exact: true }).selectOption({ index: 2 });
    await page.getByRole('tab', { name: 'Sales' }).click();
    await expect(page).toHaveURL(
      /tab=sales&from=\d{4}-\d{2}&to=\d{4}-\d{2}|from=\d{4}-\d{2}&to=\d{4}-\d{2}&tab=sales/,
    );
    expect(await noSideScroll(page)).toBe(true);
  });
});

const MONTHS_EN = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];
const monthName = (month: string) =>
  `${MONTHS_EN[Number(month.slice(5)) - 1]} ${month.slice(0, 4)}`;

/**
 * Three made-up leads with mobiles and ids that are new every run (+9197 and a random tail), dated
 * 14 months back so they never touch the default six-month report.
 */
function freshCsv(token: string): string {
  const to = todayIst().slice(0, 7);
  const [y, m] = to.split('-').map(Number) as [number, number];
  const index = y * 12 + (m - 1) - 14;
  const when = `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, '0')}-10T10:00:00+05:30`;
  const mobile = () => `+9197${String(Math.floor(Math.random() * 1e8)).padStart(8, '0')}`;
  const rows = ['A', 'B', 'C'].map(
    (letter) =>
      `e2e-${token}-${letter},${when},Pilates Launch,E2E Meta ${token} ${letter},,${mobile()}`,
  );
  return ['id,created_time,campaign_name,full_name,email,phone_number', ...rows].join('\n') + '\n';
}

/** Deletes the imported leads (the owner may delete), so the due count the other specs read is unchanged. */
async function removeLeads(baseURL: string, token: string) {
  const owner = await apiLogin(baseURL, 'owner@boss.local');
  try {
    const { inquiries } = await owner.get<{ inquiries: { id: string }[] }>(
      `/admin/inquiries?view=open&q=${token}`,
    );
    const jar = await owner.ctx.storageState();
    const csrf = jar.cookies.find((c) => c.name === 'csrf')?.value ?? '';
    for (const i of inquiries) {
      await owner.ctx.fetch(`/api/admin/inquiries/${i.id}`, {
        method: 'DELETE',
        headers: { 'X-CSRF-Token': csrf },
      });
    }
  } finally {
    await owner.dispose();
  }
}
