import { expect, test } from '@playwright/test';
import { loginPage } from './api';

// Phone navigation: a floating bar of five tabs per role (members get a raised centre Check in), a header Menu button and its side drawer.
test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

const TABS = {
  'aarav@boss.local': ['Home', 'Community', 'Check in', 'Partners', 'Alerts'],
  'owner@boss.local': ['Overview', 'Roster', 'Staff', 'Attend', 'Requests'],
  'admin@boss.local': ['Overview', 'Roster', 'Staff', 'Attend', 'Moderation'],
  'rahul@boss.local': ['Overview', 'Roster', 'Requests', 'Scan', 'Alerts'],
} as const;

for (const [email, labels] of Object.entries(TABS)) {
  test(`${email.split('@')[0]} sees exactly five tabs with PNG icons and no More button`, async ({
    page,
  }) => {
    await loginPage(page, email);
    const bar = page.getByRole('navigation', { name: 'Main tabs' });
    await expect(bar.locator('a, button')).toHaveCount(5);
    for (const [i, label] of labels.entries()) {
      await expect(bar.locator('a').nth(i)).toContainText(label);
    }
    await expect(page.getByRole('button', { name: 'More' })).toHaveCount(0);
    // Members' centre Check in is a drawn icon in a gold circle, not a PNG.
    await expect(bar.locator('img')).toHaveCount(email.startsWith('aarav') ? 4 : 5);
    for (const img of await bar.locator('img').all()) {
      await expect(img).toHaveAttribute('src', /^\/icons\/nav\/[a-z-]+\.png$/);
      await expect(img).toHaveAttribute('alt', '');
      expect(await img.evaluate((el: HTMLImageElement) => el.naturalWidth)).toBe(72);
    }
  });
}

test('the bar floats inset from the edges; only the member has a raised round Check in', async ({
  page,
}) => {
  await loginPage(page, 'aarav@boss.local');
  const bar = page.getByRole('navigation', { name: 'Main tabs' });
  const box = (await bar.boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(12);
  expect(box.x + box.width).toBeLessThanOrEqual(390 - 12);
  expect(844 - (box.y + box.height)).toBeGreaterThanOrEqual(12);
  const centre = bar.getByRole('link', { name: 'Check in' });
  await expect(centre).toHaveAttribute('href', '/member/check-in');
  const circle = (await centre.locator('span').first().boundingBox())!;
  expect(Math.abs(circle.width - circle.height)).toBeLessThan(1);
  expect(circle.width).toBeGreaterThanOrEqual(44);
  expect(circle.y).toBeLessThan(box.y); // rises above the bar
  expect(circle.x + circle.width / 2).toBeCloseTo(box.x + box.width / 2, 0);
  // Nothing hides behind the bar once scrolled to the end.
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  const last = await page.locator('main > :last-child').boundingBox();
  expect(last!.y + last!.height).toBeLessThanOrEqual(box.y);

  await centre.click();
  await expect(page).toHaveURL(/\/member\/check-in/);
  await expect(centre).toHaveAttribute('aria-current', 'page');
});

test('trainers and owners get the same floating bar with no raised button', async ({ page }) => {
  await loginPage(page, 'owner@boss.local');
  const bar = page.getByRole('navigation', { name: 'Main tabs' });
  const box = (await bar.boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(12);
  for (const link of await bar.getByRole('link').all()) {
    const icon = (await link.locator('img').boundingBox())!;
    expect(icon.y).toBeGreaterThan(box.y);
  }
});

test('the indicator slides to the tapped tab', async ({ page }) => {
  await loginPage(page, 'aarav@boss.local');
  const bar = page.getByRole('navigation', { name: 'Main tabs' });
  const pill = bar.locator('span[aria-hidden] > span').first();
  const centre = async () => {
    const box = (await pill.boundingBox())!;
    return box.x + box.width / 2;
  };
  const tabCentre = async (name: string) => {
    const box = (await bar.getByRole('link', { name }).boundingBox())!;
    return box.x + box.width / 2;
  };
  await expect.poll(centre).toBeCloseTo(await tabCentre('Home'), 0);
  await bar.getByRole('link', { name: 'Partners' }).click();
  await expect(page).toHaveURL(/\/member\/buddy/);
  await expect.poll(centre).toBeCloseTo(await tabCentre('Partners'), 0);
});

test('the member drawer lists Challenges after Events, and the bar still has five tabs', async ({
  page,
}) => {
  await loginPage(page, 'aarav@boss.local');
  await page.getByRole('button', { name: 'Menu' }).click();
  const drawer = page.getByRole('dialog', { name: 'Menu' });
  const labels = await drawer
    .getByRole('navigation', { name: 'Menu' })
    .getByRole('link')
    .allTextContents();
  expect(labels.indexOf('Challenges')).toBe(labels.indexOf('Events') + 1);
  await expect(drawer.getByRole('link', { name: 'Saved posts' })).toBeVisible();
  // Check in is the centre tab of the bar; the drawer does not repeat it.
  await expect(drawer.getByRole('link', { name: 'Check in' })).toHaveCount(0);
  await drawer.getByRole('link', { name: 'Challenges' }).click();
  await expect(page).toHaveURL(/\/member\/challenges$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Challenges' })).toBeVisible();
  const bar = page.getByRole('navigation', { name: 'Main tabs' });
  await expect(bar.locator('a, button')).toHaveCount(5);
  await expect(bar.getByRole('link', { name: 'Challenges' })).toHaveCount(0);
});

test('the Menu button opens the drawer with every item; a link and the backdrop close it', async ({
  page,
}) => {
  await loginPage(page, 'owner@boss.local');
  const menu = page.getByRole('button', { name: 'Menu' });
  const box = (await menu.boundingBox())!;
  expect(box.width).toBeGreaterThanOrEqual(44);
  expect(box.height).toBeGreaterThanOrEqual(44);
  await menu.click();
  const drawer = page.getByRole('dialog', { name: 'Menu' });
  await expect(drawer).toBeVisible();
  await expect(menu).toHaveAttribute('aria-expanded', 'true');
  for (const name of ['Staff Directory', 'Shift Management', 'Events', 'Moderation'])
    await expect(drawer.getByRole('link', { name })).toBeVisible();
  await expect(drawer.getByRole('link', { name: /open profile/ })).toBeVisible();
  await expect(drawer.getByRole('button', { name: 'Sign out' })).toBeVisible();
  const width = (await drawer.boundingBox())!.width;
  expect(width).toBeLessThanOrEqual(320);

  await drawer.getByRole('link', { name: 'Shift Management' }).click();
  await expect(page).toHaveURL(/\/admin\/shift-settings/);
  await expect(drawer).toBeHidden();
  await expect(menu).toBeFocused();

  await menu.click();
  await expect(drawer).toBeVisible();
  await page.mouse.click(380, 400); // on the backdrop, right of the drawer
  await expect(drawer).toBeHidden();
  await menu.click();
  await page.keyboard.press('Escape');
  await expect(drawer).toBeHidden();
});
