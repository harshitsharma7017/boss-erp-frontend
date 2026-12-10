import { expect, test, type Page } from '@playwright/test';

// Needs the seeded API (npm run seed in the backend, run today so the seeded week is this week).
// Serial: the edit test changes Sana's Monday and puts it back.
test.describe.configure({ mode: 'serial' });

const PASSWORD = process.env.SEED_PASSWORD ?? 'BossFitness#2026';

async function login(page: Page, email: string) {
  await page.goto('/login');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Sign in' }).click();
}

const row = (page: Page, name: string) =>
  page.getByRole('row').filter({ has: page.getByRole('rowheader', { name: new RegExp(`^${name}`) }) });

test('owner sees Amit at 56 h flagged over 48 h', async ({ page }) => {
  await login(page, 'owner@boss.local');
  await expect(page).toHaveURL(/\/admin\/overview$/);
  await page.goto('/admin/roster');
  await expect(row(page, 'Amit')).toContainText('56 h');
  await expect(row(page, 'Amit')).toContainText('Over 48 h');
  await expect(page.getByRole('region', { name: 'Flags' })).toContainText(
    'Amit is over 48 h (56 h)',
  );
});

test('owner edits a day and the hours update from the server', async ({ page }) => {
  await login(page, 'owner@boss.local');
  await expect(page).toHaveURL(/\/admin\/overview$/);
  await page.goto('/admin/roster');
  const sana = row(page, 'Sana');
  await expect(sana).toContainText('36 h');

  await page.getByRole('button', { name: /^Sana, .*Mon: Off$/ }).click();
  await page.getByRole('dialog').getByLabel('Morning').check();
  await page.getByRole('dialog').getByRole('button', { name: 'Save' }).click();
  await expect(sana).toContainText('42 h');

  // Put it back (also covers two edits in a row on one cell).
  await page.getByRole('button', { name: /^Sana, .*Mon: Morning$/ }).click();
  await page.getByRole('dialog').getByLabel('Off', { exact: true }).check();
  await page.getByRole('dialog').getByRole('button', { name: 'Save' }).click();
  await expect(sana).toContainText('36 h');
});

test('a flag in the panel jumps to and focuses its cell', async ({ page }) => {
  await login(page, 'owner@boss.local');
  await expect(page).toHaveURL(/\/admin\/overview$/);
  await page.goto('/admin/roster');
  await page.getByRole('button', { name: /Amit has no weekly off/ }).click();
  await expect(page.locator(':focus')).toHaveAttribute('id', /^cell-.+-\d{4}-\d{2}-\d{2}$/);
  await expect(page.locator(':focus')).toHaveAccessibleName(/^Amit, /);
  await page.getByRole('button', { name: /3 needed \/ 1 on floor/ }).click();
  await expect(page.locator(':focus')).toHaveAttribute('id', /^cover-/);
});

test('admin sees the roster and flags but cannot edit', async ({ page }) => {
  await login(page, 'admin@boss.local');
  await expect(page).toHaveURL(/\/admin\/overview$/);
  await page.goto('/admin/roster');
  await expect(row(page, 'Amit')).toContainText('56 h');
  await expect(page.getByRole('region', { name: 'Flags' })).toBeVisible();
  await expect(page.locator('table button')).toHaveCount(0);
  await expect(page.getByText('View only')).toBeVisible();
});

test('trainer sees My roster with seven days and total hours', async ({ page }) => {
  await login(page, 'rahul@boss.local');
  await expect(page).toHaveURL(/\/trainer\/overview$/);
  await page.goto('/trainer/roster');
  await expect(page.getByRole('heading', { name: 'My Schedule' })).toBeVisible();
  await expect(page.getByRole('listitem')).toHaveCount(7);
  await expect(page.getByText('Total this week: 50 h')).toBeVisible();
});

test('a trainer opening /admin/roster is redirected', async ({ page }) => {
  await login(page, 'rahul@boss.local');
  await expect(page).toHaveURL(/\/trainer\/overview$/);
  await page.goto('/admin/roster');
  await expect(page).toHaveURL(/\/trainer\/overview$/);
});
