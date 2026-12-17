import { expect, test } from '@playwright/test';
import { apiLogin, loginPage } from './api';

// Finance phase A on the scratch stack. Needs the API seeded (Gym and Pilates catalogue, Rahul 2 clients,
// Neha 1, limit 25). It adds one member and one payment per run, so re-seed to repeat cleanly.
test.describe.configure({ mode: 'serial' });

const rand = () => Math.random().toString(36).slice(2, 8);
/** A valid mobile (starts 6-9) that is not in the seed. */
const mobile = () => `96${String(Math.floor(Math.random() * 1e8)).padStart(8, '0')}`;

let memberUrl = '';
let receiptNo = '';

test('admin adds a member on a Pilates plan, takes a payment and opens its receipt', async ({
  page,
}) => {
  await loginPage(page, 'admin@boss.local');
  await page.goto('/admin/users');
  await page.getByRole('button', { name: 'Add user' }).click();
  const sheet = page.getByRole('dialog', { name: 'Add user' });
  await sheet.getByLabel('Email').fill(`e2e.fin.${rand()}@example.com`);
  await sheet.getByLabel('First name').fill('Finley');
  await sheet.getByLabel('Role').selectOption({ label: 'Member' });
  await sheet.getByLabel('Gender').selectOption({ label: 'Female' });
  await sheet.getByLabel('Date of birth').fill('1996-04-04');
  await sheet.getByLabel('Mobile number').fill(mobile());

  // Choosing Pilates fills in the plan, batch, trainer and fee from the mode's preset.
  await sheet.getByLabel('Mode').selectOption({ label: 'Pilates' });
  await expect(sheet.getByLabel('Plan')).toContainText('Pilates 3 months');
  await expect(sheet.getByLabel('Batch')).toContainText('7 AM');
  await expect(sheet.getByLabel('Trainer')).toContainText('Neha');
  await expect(sheet.getByLabel('Price')).toContainText('₹8,000');
  await sheet.getByRole('button', { name: 'Create user' }).click();

  const reveal = page.getByRole('status', { name: /temporary/i });
  await expect(reveal).toBeVisible();
  await page.getByRole('link', { name: 'Open membership' }).click();
  await expect(page).toHaveURL(/\/admin\/members\/[0-9a-f]{24}$/);
  memberUrl = new URL(page.url()).pathname;
  await expect(page.getByRole('region', { name: 'Current membership' })).toContainText(
    'Pilates · Pilates 3 months',
  );

  // A partial payment by UPI, then its receipt.
  await page.getByRole('button', { name: 'Record payment' }).click();
  const pay = page.getByRole('dialog', { name: /Record payment for Finley/ });
  await pay.getByLabel('Amount').fill('3000');
  await pay.getByLabel('Method').selectOption({ label: 'UPI' });
  await pay.getByLabel('Reference (optional)').fill('123456789012');
  await pay.getByRole('button', { name: 'Record payment' }).click();
  const done = page.getByText(/Payment recorded\. Receipt /);
  await expect(done).toBeVisible();
  receiptNo = ((await done.textContent()) ?? '').match(/Receipt (\S+?)\.?$/)?.[1] ?? '';
  expect(receiptNo).toMatch(/^BOSS\//);

  await page.getByRole('link', { name: receiptNo }).click();
  const receipt = page.getByRole('article', { name: 'Payment receipt' });
  await expect(receipt).toContainText(receiptNo);
  await expect(receipt).toContainText('₹3,000');
  await expect(receipt).toContainText('₹5,000'); // balance
  await expect(page.getByRole('button', { name: 'Print receipt' })).toBeVisible();
  await expect(page.getByText(/tax invoice/i)).toHaveCount(0);
});

test('the owner voids the payment; the receipt stays, marked VOID, and an admin cannot void', async ({
  page,
  browser,
}) => {
  await loginPage(page, 'owner@boss.local');
  await page.goto(memberUrl);
  const payments = page.getByRole('region', { name: 'Payments' });
  await expect(payments).toContainText(receiptNo);
  await payments.getByRole('button', { name: 'Void payment' }).click();
  const sheet = page.getByRole('dialog', { name: /Void payment/ });
  await sheet.getByLabel('Reason').fill('Entered by mistake');
  await sheet.getByRole('button', { name: 'Void', exact: true }).click();
  await expect(page.getByText(/voided\./)).toBeVisible();
  await expect(payments).toContainText('Voided: Entered by mistake');
  await expect(payments).toContainText(receiptNo);

  const adminCtx = await browser.newContext();
  const adminPage = await adminCtx.newPage();
  await loginPage(adminPage, 'admin@boss.local');
  await adminPage.goto(memberUrl);
  await expect(
    adminPage.getByRole('region', { name: 'Payments' }).getByText(receiptNo),
  ).toBeVisible();
  await expect(adminPage.getByRole('button', { name: 'Void payment' })).toHaveCount(0);
  await adminCtx.close();
});

test('the owner lowers the client limit to 1 and Overview offers Add trainer', async ({
  page,
  baseURL,
}) => {
  const owner = await apiLogin(baseURL!, 'owner@boss.local');
  try {
    await loginPage(page, 'owner@boss.local');
    await page.goto('/admin/trainers');
    await page.getByLabel('Most clients per trainer').fill('1');
    await page.getByRole('button', { name: 'Save limit' }).click();
    await expect(page.getByText('Limit saved: 1 clients per trainer.')).toBeVisible();
    await expect(page.getByText('Over limit').first()).toBeVisible();

    await page.goto('/admin/overview');
    const add = page.getByRole('link', { name: 'Add trainer' }).first();
    await expect(add).toBeVisible();
    await add.click();
    await expect(page).toHaveURL(/\/admin\/users\?add=trainer$/);
    const sheet = page.getByRole('dialog', { name: 'Add user' });
    await expect(sheet.getByLabel('Role')).toHaveValue('trainer');
  } finally {
    await owner.ctx.fetch('/api/admin/business-settings', {
      method: 'PATCH',
      headers: {
        'X-CSRF-Token':
          (await owner.ctx.storageState()).cookies.find((c) => c.name === 'csrf')?.value ?? '',
      },
      data: { trainerClientLimit: 25 },
    });
    await owner.dispose();
  }
});

test.describe('phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  test('a trainer sees their clients with no prices or phone numbers', async ({ page }) => {
    await loginPage(page, 'rahul@boss.local');
    await page.getByRole('button', { name: 'Menu' }).click();
    await page
      .getByRole('dialog', { name: 'Menu' })
      .getByRole('link', { name: 'My clients' })
      .click();
    await expect(page).toHaveURL(/\/trainer\/clients$/);
    await expect(page.getByRole('region', { name: /Current clients/ })).toBeVisible();
    const text = (await page.locator('main').textContent()) ?? '';
    expect(text).toContain('Aarav');
    expect(text).not.toMatch(/₹|\+91|balance|owes|price/i);
    await expect(page.locator('main a[href*="/members/"]')).toHaveCount(0);
  });

  test('a member sees their own membership, payments and receipt', async ({ page }) => {
    await loginPage(page, 'aarav@boss.local');
    await page.getByRole('button', { name: 'Menu' }).click();
    await page
      .getByRole('dialog', { name: 'Menu' })
      .getByRole('link', { name: 'Membership' })
      .click();
    await expect(page).toHaveURL(/\/member\/membership$/);
    await expect(page.getByRole('region', { name: 'Current membership' })).toBeVisible();
    await expect(page.getByRole('region', { name: 'Payments' })).toBeVisible();
    await page.goto('/admin/members');
    await expect(page).toHaveURL(/\/member\/home$/);
  });
});
