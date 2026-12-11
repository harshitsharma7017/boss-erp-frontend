import { expect, test, type Page } from '@playwright/test';
import { PASSWORD, resetBuddyPair } from './api';

// Needs the seeded API. Serial: Aarav and Kabir are reset through the member API before and after,
// so the spec can run again on the same seed.
test.describe.configure({ mode: 'serial' });

async function login(page: Page, email: string) {
  await page.goto('/login');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Sign in' }).click();
}

test.beforeAll(async ({ baseURL }) => resetBuddyPair(baseURL!));
test.afterAll(async ({ baseURL }) => resetBuddyPair(baseURL!));

test('Aarav invites Kabir, Kabir is notified and accepts, both see "It\'s a match"', async ({
  page,
  browser,
}) => {
  await login(page, 'aarav@boss.local');
  await expect(page).toHaveURL(/\/member\/buddy$/);
  const card = page.getByRole('article', { name: 'Your top match' });
  await expect(card.getByRole('heading', { name: 'Kabir' })).toBeVisible();
  await expect(card.getByText('100% match')).toBeVisible();
  await expect(card.getByText('Same goal: muscle gain')).toBeVisible();
  // No contact details on the card.
  await expect(card).not.toContainText(/\+91|@boss/);
  await card.getByRole('button', { name: 'Send invite' }).click();
  await expect(page.getByText('Invite sent to Kabir.')).toBeVisible();

  const kabirCtx = await browser.newContext();
  const kabir = await kabirCtx.newPage();
  await login(kabir, 'kabir@boss.local');
  await expect(kabir).toHaveURL(/\/member\/buddy$/);
  await kabir.goto('/member/notifications');
  await expect(kabir.getByText('Aarav invited you to train together.')).toBeVisible();
  await kabir.goto('/member/buddy/invites');
  await expect(kabir.getByText('Aarav wants to train with you')).toBeVisible();
  await kabir.getByRole('button', { name: 'Accept' }).click();
  await expect(kabir).toHaveURL(/\/member\/buddy\/matches\/[0-9a-f]{24}$/);
  await expect(kabir.getByRole('heading', { name: "It's a match" })).toBeVisible();
  await expect(kabir.getByText('Intermediate')).toBeVisible();

  // Aarav sees the celebration dialog the next time Gym Buddy loads.
  await page.goto('/member/buddy');
  const dialog = page.getByRole('dialog', { name: "It's a match" });
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: 'Continue' }).click();
  await expect(dialog).toBeHidden();
  await page.goto('/member/buddy/matches');
  await expect(page.getByRole('heading', { name: 'Kabir' })).toBeVisible();
  await kabirCtx.close();
});

test('Diya (verified, women-only) sees Meera as her top match', async ({ page }) => {
  await login(page, 'diya@boss.local');
  await expect(page).toHaveURL(/\/member\/buddy$/);
  const card = page.getByRole('article', { name: 'Your top match' });
  await expect(card.getByRole('heading', { name: 'Meera' })).toBeVisible();
});
