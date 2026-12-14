import { expect, test } from '@playwright/test';
import { loginPage } from './api';

// Needs the seeded API: Aarav has an 18-day streak and ranks; Ishaan opted out of the ranking.
test('members land on Home with their streak, rank, quick actions and events', async ({ page }) => {
  await loginPage(page, 'aarav@boss.local');
  await expect(page).toHaveURL(/\/member\/home$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Hey Aarav' })).toBeVisible();
  const progress = page.getByRole('region', { name: 'Your progress' });
  await expect(progress.getByText('18 days', { exact: true })).toBeVisible();
  await expect(progress.getByText(/#\d+/)).toBeVisible();
  const actions = page.getByRole('region', { name: 'Quick actions' });
  for (const name of ['Check in', 'Find partner', 'Book together', 'Events'])
    await expect(actions.getByRole('link', { name })).toBeVisible();
  await expect(page.getByText('HYROX Bootcamp')).toBeVisible();
  // The Community preview loads lazily when scrolled near.
  await page.getByRole('heading', { name: 'Community' }).scrollIntoViewIfNeeded();
  await expect(page.getByRole('link', { name: 'Open', exact: true })).toBeVisible();
});

test.describe('phone layout, 390 px', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  test('Home shows renewal, nutrition, water, streak and Today at BOSS; a glass can be tapped', async ({
    page,
  }) => {
    await loginPage(page, 'aarav@boss.local');
    await expect(page.getByRole('heading', { level: 1, name: 'Hey Aarav' })).toBeVisible();

    const renewal = page.getByRole('region', { name: /Renewal due in 5 days/ });
    await expect(renewal).toContainText('Gym · 3 months · ₹6,900');
    await expect(renewal.getByRole('button', { name: 'Pay' })).toBeVisible();

    const nutrition = page.getByRole('region', { name: 'Nutrition today' });
    await expect(nutrition.getByRole('img', { name: /860 kcal left/ })).toBeVisible();
    await expect(nutrition.getByRole('progressbar')).toHaveCount(3);

    const water = page.getByRole('region', { name: 'Water' });
    await expect(water).toContainText('Tap a glass, 250 ml each');
    const glasses = water.getByRole('button');
    await expect(glasses).toHaveCount(12);
    const box = (await glasses.first().boundingBox())!;
    expect(box.width).toBeGreaterThanOrEqual(44);
    expect(box.height).toBeGreaterThanOrEqual(44);
    await glasses.nth(2).click();
    await expect(glasses.nth(2)).toHaveAttribute('aria-pressed', 'true');
    await expect(water).toContainText('0.25 L / 3 L');
    await glasses.nth(2).click();
    await expect(water).toContainText('0 L / 3 L');

    const streak = page.getByRole('region', { name: 'Your progress' });
    await expect(streak.getByText('18 days', { exact: true })).toBeVisible();
    await expect(streak.getByRole('link', { name: 'Check in' })).toHaveAttribute(
      'href',
      '/member/check-in',
    );

    const today = page.getByRole('region', { name: 'Today at BOSS' });
    await expect(today.getByRole('listitem')).toHaveCount(4);
    await expect(today).toContainText('HIIT Burn');

    await renewal.getByRole('button', { name: 'Pay' }).click();
    await expect(
      page.getByRole('dialog', { name: 'Online payment is not available yet' }),
    ).toBeVisible();
  });
});

test('a member who opted out of the ranking sees no rank', async ({ page }) => {
  await loginPage(page, 'ishaan@boss.local');
  const progress = page.getByRole('region', { name: 'Your progress' });
  await expect(progress).toBeVisible();
  await expect(progress.getByText(/#\d+/)).toHaveCount(0);
});

test('the dashboard never returns phone numbers', async ({ page }) => {
  await loginPage(page, 'aarav@boss.local');
  const res = await page.request.get('/api/members/me/dashboard');
  expect(res.ok()).toBe(true);
  expect(await res.text()).not.toMatch(/phone|\+91|\b\d{10}\b/i);
});
