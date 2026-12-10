import { expect, test, type Page } from '@playwright/test';

// Seed users (boss-erp-backend src/seed/fixtures/users.ts): <name>@boss.local, all sharing the
// API's SEED_PASSWORD.
const PASSWORD = process.env.SEED_PASSWORD ?? 'BossFitness#2026';
const USERS = {
  owner: { email: 'owner@boss.local', home: /\/admin\/roster$/ },
  admin: { email: 'admin@boss.local', home: /\/admin\/roster$/ },
  trainer: { email: 'rahul@boss.local', home: /\/trainer\/roster$/ },
  member: { email: 'aarav@boss.local', home: /\/member\/feed$/ },
} as const;

async function login(page: Page, email: string, password = PASSWORD) {
  await page.goto('/login');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
}

const sidebar = (page: Page) => page.locator('aside');
const tabs = (page: Page) => page.getByRole('navigation', { name: 'Primary' });

for (const role of ['owner', 'admin'] as const) {
  test(`${role} signs in and sees the sidebar layout`, async ({ page }) => {
    await login(page, USERS[role].email);
    await expect(page).toHaveURL(USERS[role].home);
    await expect(sidebar(page)).toBeVisible();
    await expect(sidebar(page).getByRole('link', { name: 'Users' })).toBeVisible();
    // Owner-only entries (decision 5).
    const shiftSettings = sidebar(page).getByRole('link', { name: 'Shift settings' });
    if (role === 'owner') await expect(shiftSettings).toBeVisible();
    else await expect(shiftSettings).toHaveCount(0);
  });
}

for (const role of ['trainer', 'member'] as const) {
  test(`${role} signs in and sees bottom tabs`, async ({ page }) => {
    await login(page, USERS[role].email);
    await expect(page).toHaveURL(USERS[role].home);
    await expect(sidebar(page)).toHaveCount(0);
    await expect(tabs(page).getByRole('link')).toHaveCount(5);
  });
}

test('a trainer is blocked from owner routes', async ({ page }) => {
  await login(page, USERS.trainer.email);
  await expect(page).toHaveURL(USERS.trainer.home);
  await page.goto('/admin/shift-settings');
  await expect(page).toHaveURL(USERS.trainer.home);
  await expect(sidebar(page)).toHaveCount(0);
});

test('owner creates a member who must change the temporary password at first login', async ({
  page,
}) => {
  const email = `e2e-${Date.now()}@boss.local`;
  await login(page, USERS.owner.email);
  await expect(page).toHaveURL(USERS.owner.home);
  await sidebar(page).getByRole('link', { name: 'Users' }).click();

  await page.getByLabel('Email').fill(email);
  await page.getByLabel('First name').fill('Nia');
  await page.getByLabel('Role').selectOption('member');
  await page.getByRole('button', { name: 'Create user' }).click();
  const temporary = (await page.getByRole('status').locator('code').textContent())!.trim();
  expect(temporary).toMatch(/^[A-Za-z0-9]{14}$/);

  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page).toHaveURL(/\/login$/);

  await login(page, email, temporary);
  await expect(page).toHaveURL(/\/change-password$/);
  // Nothing else is reachable until the password is changed.
  await page.goto('/member/feed');
  await expect(page).toHaveURL(/\/change-password$/);

  const next = `New-Pass-${Date.now()}`;
  await page.getByLabel('Current (temporary) password').fill(temporary);
  await page.getByLabel('New password', { exact: true }).fill(next);
  await page.getByLabel('Confirm new password').fill(next);
  await page.getByRole('button', { name: 'Change password' }).click();
  await expect(page).toHaveURL(/\/member\/feed$/);
  await expect(tabs(page).getByRole('link')).toHaveCount(5);
});
