import { expect, test, type Page } from '@playwright/test';

// Seed users (boss-erp-backend src/seed/fixtures/users.ts). Dev OTP is OTP_DEV_CODE of the API.
const OTP = process.env.OTP_DEV_CODE ?? '123456';
const USERS = {
  owner: { phone: '9000000001', home: /\/admin\/roster$/ },
  admin: { phone: '9000000002', home: /\/admin\/roster$/ },
  trainer: { phone: '9000000011', home: /\/trainer\/roster$/ },
  member: { phone: '9000000021', home: /\/member\/feed$/ },
} as const;

async function login(page: Page, phone: string) {
  await page.goto('/login');
  await page.getByLabel('Mobile number').fill(phone);
  await page.getByRole('button', { name: 'Send code' }).click();
  await page.getByLabel('6-digit code').fill(OTP);
  await page.getByRole('button', { name: 'Verify' }).click();
}

const sidebar = (page: Page) => page.locator('aside');
const tabs = (page: Page) => page.getByRole('navigation', { name: 'Primary' });

for (const role of ['owner', 'admin'] as const) {
  test(`${role} signs in and sees the sidebar layout`, async ({ page }) => {
    await login(page, USERS[role].phone);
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
    await login(page, USERS[role].phone);
    await expect(page).toHaveURL(USERS[role].home);
    await expect(sidebar(page)).toHaveCount(0);
    await expect(tabs(page).getByRole('link')).toHaveCount(5);
  });
}

test('a trainer is blocked from owner routes', async ({ page }) => {
  await login(page, USERS.trainer.phone);
  await expect(page).toHaveURL(USERS.trainer.home);
  await page.goto('/admin/shift-settings');
  await expect(page).toHaveURL(USERS.trainer.home);
  await expect(sidebar(page)).toHaveCount(0);
});
