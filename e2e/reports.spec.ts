import { expect, test, type Page } from '@playwright/test';
import { apiLogin, loginPage } from './api';

// Finance report and expenses (phase C) on the scratch stack. The seed has 19 expenses from July to December (one
// voided) and every seeded month is a loss. The expenses test adds one expense and voids it again, so the totals end
// where they began, but it leaves a voided row behind (the spec still repeats; re-seed to start clean). Sales and Leads join this spec in
// phase D.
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
    // Every page load waits out the 3 s boot splash, and this opens six pages and three sessions.
    test.setTimeout(120_000);
    for (const [email, home] of [
      ['admin@boss.local', /\/admin\/overview$/],
      ['rahul@boss.local', /\/trainer\/overview$/],
      ['aarav@boss.local', /\/member\/home$/],
    ] as const) {
      await page.context().clearCookies();
      await loginPage(page, email);
      for (const path of ['/admin/reports', '/admin/expenses']) {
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
