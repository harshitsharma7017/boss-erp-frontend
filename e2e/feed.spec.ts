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
  await expect(page).toHaveURL(/\/member\/home$/);
  await page.goto('/member/feed');
}

test('a member posts a photo, likes it by double tap, saves it and finds it in Saved', async ({
  page,
}) => {
  await login(page, 'aarav@boss.local');
  // No long digit runs: the server rejects those as phone numbers.
  const caption = `e2e post ${Math.random().toString(36).slice(2, 8)} #leg`;

  await page.getByRole('link', { name: 'New post', exact: true }).click();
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

  // Saved is no longer in the feed header; it is in the sidebar (drawer on phones).
  await page.getByRole('link', { name: 'Saved posts', exact: true }).first().click();
  await expect(page).toHaveURL(/\/member\/feed\/saved|\/member\/saved/);
  await expect(page.getByRole('link', { name: /Open saved post by Aarav/ }).first()).toBeVisible();
});

test('the feed has no categories, header icon, Saved or Refresh; the New post button sits at the right of the toolbar', async ({
  page,
}) => {
  await login(page, 'aarav@boss.local');
  await expect(page.getByRole('feed')).toBeVisible();
  // Kept for screen readers, not drawn.
  const h1 = page.getByRole('heading', { level: 1, name: 'Community' });
  await expect(h1).toHaveCount(1);
  await expect(h1).not.toBeInViewport({ ratio: 0.5 });
  await expect(page.getByRole('tablist')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Refresh' })).toHaveCount(0);
  await expect(page.getByRole('link', { name: 'Saved', exact: true })).toHaveCount(0);
  await expect(page.getByText('Photos from the BOSS floor')).toHaveCount(0);
  // Posts carry no channel badge.
  await expect(page.getByRole('article').first().getByText('General', { exact: true })).toHaveCount(
    0,
  );
  const post = page.getByRole('link', { name: 'New post', exact: true });
  const box = (await post.boundingBox())!;
  const feed = (await page.getByRole('feed').boundingBox())!;
  expect(box.x + box.width).toBeGreaterThan(feed.x + feed.width - 4);
  expect(box.y).toBeLessThan(feed.y);
});

test.describe('phone, 390 px', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  test('the + sits at the right of the app bar on the feed only and opens the composer', async ({
    page,
  }) => {
    await login(page, 'aarav@boss.local');
    const plus = page.getByRole('link', { name: 'New post', exact: true });
    await expect(plus).toBeVisible();
    const box = (await plus.boundingBox())!;
    expect(box.width).toBeGreaterThanOrEqual(44);
    expect(box.height).toBeGreaterThanOrEqual(44);
    expect(box.x + box.width).toBeGreaterThan(390 - 16);
    expect(box.y + box.height).toBeLessThanOrEqual(60);
    await page
      .getByRole('navigation', { name: 'Main tabs' })
      .getByRole('link', { name: 'Home' })
      .click();
    await expect(page).toHaveURL(/\/member\/home$/);
    await expect(page.getByRole('link', { name: 'New post', exact: true })).toHaveCount(0);
    await page.goto('/member/feed');
    await plus.click();
    await expect(page).toHaveURL(/\/member\/feed\/new$/);
    await expect(page.getByLabel('Choose photo')).toBeAttached();
    await expect(page.getByLabel('Channel')).toHaveCount(0);
    // Sub-page: Back replaces the + in the app bar and no in-page back link remains.
    await expect(plus).toHaveCount(0);
    const back = page.getByRole('link', { name: 'Back', exact: true });
    await expect(back).toBeVisible();
    const backBox = (await back.boundingBox())!;
    expect(backBox.width).toBeGreaterThanOrEqual(44);
    expect(backBox.y + backBox.height).toBeLessThanOrEqual(60);
    await expect(page.getByRole('main').getByRole('link', { name: /back/i })).toHaveCount(0);
    await back.click();
    await expect(page).toHaveURL(/\/member\/feed$/);
  });
});

test('a video renamed or not is refused before upload', async ({ page }) => {
  await login(page, 'aarav@boss.local');
  await page.getByRole('link', { name: 'New post', exact: true }).click();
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

test('a click outside closes a sheet, but a click on it or a drag out of it does not', async ({
  page,
}) => {
  await login(page, 'aarav@boss.local');
  const opener = page.getByRole('button', { name: 'Add to your story' });
  await opener.click();
  const sheet = page.getByRole('dialog', { name: 'New story' });
  const caption = sheet.getByRole('textbox');
  await caption.fill('select me');
  const box = (await sheet.boundingBox())!;

  await page.mouse.click(box.x + 5, box.y + 5); // the sheet's own padding
  await expect(sheet).toBeVisible();

  const text = (await caption.boundingBox())!;
  await page.mouse.move(text.x + 40, text.y + 15);
  await page.mouse.down();
  await page.mouse.move(20, 300, { steps: 5 });
  await page.mouse.up();
  await expect(sheet).toBeVisible();
  await expect(caption).toHaveValue('select me');

  await page.mouse.click(20, 300);
  await expect(sheet).toBeHidden();
  await expect(opener).toBeFocused();
});

test('a story opens from its bubble, stays open, moves on and closes', async ({ page }) => {
  await login(page, 'aarav@boss.local');
  const bubbles = page
    .getByRole('region', { name: 'Stories' })
    .getByRole('button', { name: /^Story from/ });
  await expect(bubbles.first()).toBeVisible();
  // The row reorders once stories are seen, so pick two people up front and find them by name.
  const names = await bubbles.evaluateAll((l) =>
    l.map((b) => b.getAttribute('aria-label')!.replace(', seen', '')),
  );
  const viewer = page.getByRole('dialog', { name: /^Story from/ });

  for (const name of [names[0]!, names[names.length - 1]!]) {
    await bubbles.and(page.getByLabel(name)).click();
    await viewer.getByRole('button', { name: 'Pause' }).click();
    // The dev server runs StrictMode: a late close event or a refetch must not close or swap it.
    await page.waitForTimeout(500);
    await expect(viewer).toHaveAccessibleName(name);
    await expect(page).toHaveURL(/[?&]story=/);
    await page.keyboard.press('Escape');
    await expect(viewer).toBeHidden();
    await expect(page).not.toHaveURL(/story=/);
  }

  // Next runs through every story and closes after the last one.
  await bubbles.and(page.getByLabel(names[0]!)).click();
  await expect(viewer).toBeVisible();
  await expect(async () => {
    await viewer.getByRole('button', { name: 'Next story' }).click({ timeout: 500 });
    await expect(viewer).toBeHidden({ timeout: 50 });
  }).toPass({ intervals: [50], timeout: 15_000 });
});
