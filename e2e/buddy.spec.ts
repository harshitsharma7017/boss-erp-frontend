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
  await page.waitForURL((url) => !url.pathname.startsWith('/login'));
}

test.beforeAll(async ({ baseURL }) => resetBuddyPair(baseURL!));
test.afterAll(async ({ baseURL }) => resetBuddyPair(baseURL!));

test('Aarav invites Kabir, Kabir is notified and accepts, both see "It\'s a match"', async ({
  page,
  browser,
}) => {
  await login(page, 'aarav@boss.local');
  await page.goto('/member/buddy'); // the member home is Home now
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
  await kabir.goto('/member/buddy'); // the member home is Home now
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

test('Aarav books a session with one tap; both see it and the reminder text', async ({
  page,
  browser,
}) => {
  await login(page, 'aarav@boss.local');
  await page.goto('/member/buddy/matches');
  await page.getByRole('link', { name: 'View match' }).first().click();
  await expect(page.getByText(/Suggested: /)).toBeVisible();
  await page.getByRole('button', { name: 'Book together' }).click();
  await expect(page.getByText('Session booked.')).toBeVisible();

  await page.goto('/member/book');
  const mine = page.getByRole('article', { name: 'With Kabir' });
  await expect(mine.getByText('2 h before: Reminder due')).toBeVisible();
  await expect(mine.getByText('15 min before: Reminder due')).toBeVisible();

  const kabirCtx = await browser.newContext();
  const kabir = await kabirCtx.newPage();
  await login(kabir, 'kabir@boss.local');
  await kabir.goto('/member/notifications');
  await expect(kabir.getByText(/Aarav booked .* for you both\./)).toBeVisible();
  await kabir.goto('/member/book');
  const theirs = kabir.getByRole('article', { name: 'With Aarav' });
  await expect(theirs).toBeVisible();
  await expect(theirs.getByText('2 h before: Reminder due')).toBeVisible();
  await kabirCtx.close();
});

test('Aarav blocks Kabir: both Discover screens are empty and the session is gone', async ({
  page,
  browser,
}) => {
  await login(page, 'aarav@boss.local');
  await page.goto('/member/buddy/matches');
  await page.getByRole('link', { name: 'View match' }).first().click();
  await page.getByRole('button', { name: 'Report or block Kabir' }).click();
  const dialog = page.getByRole('dialog', { name: 'Report or block Kabir' });
  await dialog.getByRole('button', { name: 'Block only' }).click();
  await dialog.getByRole('button', { name: 'Block', exact: true }).click();
  await expect(page).toHaveURL(/\/member\/buddy$/);
  await expect(page.getByText('Kabir blocked.')).toBeVisible();
  await expect(page.getByRole('article', { name: 'Your top match' })).toBeHidden();
  await expect(
    page.getByText('No match right now. Check back later, or try a different usual time.'),
  ).toBeVisible();

  const kabirCtx = await browser.newContext();
  const kabir = await kabirCtx.newPage();
  await login(kabir, 'kabir@boss.local');
  await kabir.goto('/member/buddy');
  await expect(kabir.getByRole('article', { name: 'Your top match' })).toBeHidden();
  await expect(
    kabir.getByText('No match right now. Check back later, or try a different usual time.'),
  ).toBeVisible();
  await kabir.goto('/member/book');
  await expect(kabir.getByText('No sessions booked yet.')).toBeVisible();
  // Kabir was not told about the block, and his notifications about Aarav are gone.
  await kabir.goto('/member/notifications');
  // (The seed gives him others, so wait for the list before looking.)
  await expect(kabir.getByRole('main').getByRole('listitem').first()).toBeVisible();
  await expect(kabir.getByRole('main').getByText(/Aarav/)).toHaveCount(0);
  await kabirCtx.close();

  await page.goto('/member/buddy/blocked');
  await expect(page.getByRole('heading', { name: 'Kabir' })).toBeVisible();
  await page.getByRole('button', { name: 'Unblock Kabir' }).click();
  await expect(page.getByText('Kabir unblocked.')).toBeVisible();
});

test('Diya (verified, women-only) sees Meera as her top match', async ({ page }) => {
  await login(page, 'diya@boss.local');
  await page.goto('/member/buddy'); // the member home is Home now
  await expect(page).toHaveURL(/\/member\/buddy$/);
  const card = page.getByRole('article', { name: 'Your top match' });
  await expect(card.getByRole('heading', { name: 'Meera' })).toBeVisible();
});
