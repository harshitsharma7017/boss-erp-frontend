import { expect, test, type Page } from '@playwright/test';
import { PASSWORD, resetBuddyPair } from './api';

// Needs the seeded API. Kabir reports Aarav (without blocking) and the admin dismisses it, so the
// seed is left as it was.
test.describe.configure({ mode: 'serial' });

async function login(page: Page, email: string) {
  await page.goto('/login');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.waitForURL((url) => !url.pathname.startsWith('/login'));
}

test.beforeAll(async ({ baseURL }) => resetBuddyPair(baseURL!));
test.afterAll(async ({ baseURL }) => resetBuddyPair(baseURL!));

test('Kabir reports Aarav and the admin sees it in Moderation', async ({ page, browser }) => {
  await login(page, 'kabir@boss.local');
  await page.goto('/member/buddy');
  const card = page.getByRole('article', { name: 'Your top match' });
  await expect(card.getByRole('heading', { name: 'Aarav' })).toBeVisible();
  await card.getByRole('button', { name: 'Report or block Aarav' }).click();
  const dialog = page.getByRole('dialog', { name: 'Report or block Aarav' });
  await expect(dialog.getByRole('checkbox', { name: 'Also block Aarav' })).toBeChecked();
  await dialog.getByRole('radio', { name: 'Harassment' }).check();
  await dialog.getByRole('checkbox', { name: 'Also block Aarav' }).uncheck();
  await dialog.getByLabel('Add a note (optional)').fill('Kept messaging after I said no');
  await dialog.getByRole('button', { name: 'Send report' }).click();
  await expect(page.getByText('Report sent. The gym team will review it.')).toBeVisible();

  const adminCtx = await browser.newContext();
  const admin = await adminCtx.newPage();
  await login(admin, 'admin@boss.local');
  await admin.goto('/admin/moderation');
  // The seed also holds open content reports about Aarav; this spec is about the member report.
  await admin.getByRole('tab', { name: 'Members' }).click();
  const row = admin
    .getByRole('listitem')
    .filter({ has: admin.getByRole('heading', { name: 'Aarav' }) });
  await expect(row).toBeVisible();
  await expect(row.getByText('Reported by Kabir')).toBeVisible();
  await expect(row.getByText('Harassment')).toBeVisible();
  await expect(row.getByText('Kept messaging after I said no')).toBeVisible();
  await expect(row).not.toContainText(/\+91|@boss/);

  await row.getByRole('button', { name: 'Dismiss' }).click();
  const sheet = admin.getByRole('dialog', { name: 'Dismiss report' });
  await sheet.getByLabel('Note for the record (optional)').fill('Checked, no action');
  await sheet.getByRole('button', { name: 'Dismiss' }).click();
  await expect(admin.getByText('Report updated.')).toBeVisible();
  await expect(admin.getByText('No open reports.')).toBeVisible();
  await adminCtx.close();
});
