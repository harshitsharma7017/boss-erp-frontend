import { expect, test, type Page } from '@playwright/test';

// Seed users (boss-erp-backend src/seed/fixtures/users.ts): <name>@boss.local, all sharing the
// API's SEED_PASSWORD.
const PASSWORD = process.env.SEED_PASSWORD ?? 'BossFitness#2026';
const USERS = {
  owner: { email: 'owner@boss.local', home: /\/admin\/overview$/ },
  admin: { email: 'admin@boss.local', home: /\/admin\/overview$/ },
  trainer: { email: 'rahul@boss.local', home: /\/trainer\/overview$/ },
  member: { email: 'aarav@boss.local', home: /\/member\/home$/ },
} as const;

async function login(page: Page, email: string, password = PASSWORD) {
  await page.goto('/login');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
}

const sidebar = (page: Page) => page.locator('aside');
const tabs = (page: Page) => page.getByRole('navigation', { name: 'Primary' });
// Sidebar links per role (trainer: Portal, Roster, My clients, Requests, Scan, Alerts; members: Home, Diet, Membership,
// Community, Partners, Booking, Events, Challenges, Saved, Alerts; Check in is the centre tab only), plus the
// "Coming soon" preview pages (trainer: My work; members: Progress, Levels, Water, My plan).
const NAV_COUNT = { trainer: 7, member: 14 } as const;

for (const role of ['owner', 'admin'] as const) {
  test(`${role} signs in and sees the sidebar layout`, async ({ page }) => {
    await login(page, USERS[role].email);
    await expect(page).toHaveURL(USERS[role].home);
    await expect(sidebar(page)).toBeVisible();
    await expect(sidebar(page).getByRole('link', { name: 'Staff Directory' })).toBeVisible();
    // Owner-only entries (decision 5).
    const shiftSettings = sidebar(page).getByRole('link', { name: 'Shift Management' });
    if (role === 'owner') await expect(shiftSettings).toBeVisible();
    else await expect(shiftSettings).toHaveCount(0);
  });
}

for (const role of ['trainer', 'member'] as const) {
  test(`${role} signs in and sees only their own navigation`, async ({ page }) => {
    await login(page, USERS[role].email);
    await expect(page).toHaveURL(USERS[role].home);
    await expect(tabs(page).getByRole('link')).toHaveCount(NAV_COUNT[role]);
    await expect(sidebar(page).getByRole('link', { name: 'Staff Directory' })).toHaveCount(0);
  });
}

test('a trainer is blocked from owner routes', async ({ page }) => {
  await login(page, USERS.trainer.email);
  await expect(page).toHaveURL(USERS.trainer.home);
  await page.goto('/admin/shift-settings');
  await expect(page).toHaveURL(USERS.trainer.home);
  await expect(sidebar(page).getByRole('link', { name: 'Shift Management' })).toHaveCount(0);
});

test('owner creates a member who must change the temporary password at first login', async ({
  page,
}) => {
  const email = `e2e-${Date.now()}@boss.local`;
  await login(page, USERS.owner.email);
  await expect(page).toHaveURL(USERS.owner.home);
  await sidebar(page).getByRole('link', { name: 'Staff Directory' }).click();

  await page.getByRole('button', { name: 'Add user' }).click();
  const sheet = page.getByRole('dialog');
  await sheet.getByLabel('Email').fill(email);
  await sheet.getByLabel('First name').fill('Nia');
  await sheet.getByLabel('Role').selectOption('member');
  await sheet.getByLabel('Mobile number').fill(`9${String(Date.now()).slice(-9)}`);
  await sheet.getByLabel('Gender').selectOption('male');
  await sheet.getByLabel('Date of birth').fill('1995-05-05');
  await sheet.getByRole('button', { name: 'Create user' }).click();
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
  await page.getByLabel('Current (temporary) password', { exact: true }).fill(temporary);
  await page.getByLabel('New password', { exact: true }).fill(next);
  await page.getByLabel('Confirm new password', { exact: true }).fill(next);
  await page.getByRole('button', { name: 'Change password' }).click();
  await expect(page).toHaveURL(USERS.member.home);
  await expect(tabs(page).getByRole('link')).toHaveCount(NAV_COUNT.member);
});

test('the boot splash is in the HTML and gone once the app renders', async ({ page, request }) => {
  const html = await (await request.get('/login')).text();
  expect(html).toContain('class="boot"');
  await page.goto('/login');
  await expect(page.getByRole('button', { name: 'Sign in' })).toBeVisible();
  await expect(page.locator('.boot')).toHaveCount(0);
});
