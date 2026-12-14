import { expect, test } from '@playwright/test';
import { loginPage } from './api';

// Needs the seeded API: Aarav has an 18-day streak and ranks; Ishaan opted out of the ranking.
test('members land on Home with their streak, rank, quick actions and events', async ({ page }) => {
  await loginPage(page, 'aarav@boss.local');
  await expect(page).toHaveURL(/\/member\/home$/);
  await expect(page.getByRole('heading', { level: 1, name: /Aarav/ })).toBeVisible();
  const progress = page.getByRole('group', { name: 'Your progress' });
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

test('a member who opted out of the ranking sees no rank', async ({ page }) => {
  await loginPage(page, 'ishaan@boss.local');
  const progress = page.getByRole('group', { name: 'Your progress' });
  await expect(progress).toBeVisible();
  await expect(progress.getByText(/#\d+/)).toHaveCount(0);
});

test('the dashboard never returns phone numbers', async ({ page }) => {
  await loginPage(page, 'aarav@boss.local');
  const res = await page.request.get('/api/members/me/dashboard');
  expect(res.ok()).toBe(true);
  expect(await res.text()).not.toMatch(/phone|\+91|\b\d{10}\b/i);
});
