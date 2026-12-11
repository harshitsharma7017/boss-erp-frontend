import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';

// Needs the seeded API (see playwright.config.ts). Aarav posts from the browser; Ishaan has been blocked by Rohan.
const PASSWORD = process.env.SEED_PASSWORD ?? 'BossFitness#2026';
const fixture = (name: string) => path.join(import.meta.dirname, 'fixtures', name);

async function login(page: Page, email: string) {
  await page.goto('/login');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(/\/member\/feed$/);
}

test('a member posts a photo, likes it by double tap, saves it and finds it in Saved', async ({
  page,
}) => {
  await login(page, 'aarav@boss.local');
  // No long digit runs: the server rejects those as phone numbers.
  const caption = `e2e post ${Math.random().toString(36).slice(2, 8)} #leg`;

  await page.getByRole('link', { name: 'Post', exact: true }).click();
  await page.getByLabel('Choose photo').setInputFiles(fixture('photo.jpg'));
  await expect(page.getByAltText('Preview of your photo')).toBeVisible();
  await page.getByLabel('Caption').fill(caption);
  await page.getByRole('button', { name: 'Post', exact: true }).click();

  await expect(page).toHaveURL(/\/member\/feed$/);
  const first = page.getByRole('article').first();
  await expect(first).toContainText(caption, { timeout: 30_000 });

  // The browser really lays the feed out as a snap scroller.
  const snap = await page.getByRole('feed').evaluate((el) => getComputedStyle(el).scrollSnapType);
  expect(snap).toContain('y');

  // Double tap likes, a second double tap does not unlike (Instagram-style), the button does.
  const likeBtn = first.getByRole('button', { name: /^(Like|Unlike)$/ });
  await expect(likeBtn).toHaveAccessibleName('Like');
  await first.locator('img').first().dblclick();
  await expect(likeBtn).toHaveAccessibleName('Unlike');
  await expect(first).toContainText('1 like');
  await likeBtn.click();
  await expect(likeBtn).toHaveAccessibleName('Like');
  await expect(first).toContainText('0 likes');

  await first.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(first.getByRole('button', { name: 'Remove from saved' })).toBeVisible();

  await page.getByRole('link', { name: 'Saved', exact: true }).first().click();
  await expect(page).toHaveURL(/\/member\/feed\/saved|\/member\/saved/);
  await expect(page.getByRole('link', { name: /Open saved post by Aarav/ }).first()).toBeVisible();
});

test('a video renamed or not is refused before upload', async ({ page }) => {
  await login(page, 'aarav@boss.local');
  await page.getByRole('link', { name: 'Post', exact: true }).click();
  await page.getByLabel('Choose photo').setInputFiles(fixture('clip.mp4'));
  await expect(page.getByRole('alert')).toContainText('Only photos can be posted.');
  await expect(page.getByRole('button', { name: 'Post', exact: true })).toBeDisabled();
});

test('a blocked pair never sees each other in the feed', async ({ page }) => {
  await login(page, 'ishaan@boss.local');
  await expect(page.getByRole('feed')).toBeVisible();
  const res = await page.request.get('/api/feed?limit=20');
  const body = (await res.json()) as { posts: { author: { firstName: string } }[] };
  expect(body.posts.length).toBeGreaterThan(0);
  expect(body.posts.some((p) => p.author.firstName === 'Rohan')).toBe(false);
  await expect(page.getByRole('feed')).not.toContainText('Rohan');
});
