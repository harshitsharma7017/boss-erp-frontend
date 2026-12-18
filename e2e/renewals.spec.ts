import { expect, test, type Page } from '@playwright/test';
import { apiLogin, loginPage } from './api';

// Renewals (phase B) on a phone, against the seeded scratch stack: Aarav is due (ends in 7 days), Meera is
// overdue (3 sent reminders), Rohan has lapsed. The member Alerts test needs the sweep to have run once
// (`npm run job:renewal-sweep -- --any-hour` in the backend, against the same database); it skips otherwise.
// Clicking WhatsApp or SMS logs a contact, so the contact text is checked by pattern and the spec can repeat.
test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });
test.describe.configure({ mode: 'serial' });

/** The WhatsApp tab would open wa.me: answer it locally so the spec never leaves the machine. */
async function stubOutsideLinks(page: Page) {
  await page.context().route('https://wa.me/**', (route) => route.fulfill({ body: 'ok' }));
}

const noSideScroll = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);

test('admin sees Due, Overdue and Lapsed, with the count in the menu', async ({ page }) => {
  await loginPage(page, 'admin@boss.local');
  await page.getByRole('button', { name: 'Menu' }).click();
  const menu = page.getByRole('dialog', { name: 'Menu' });
  await expect(menu.getByRole('link', { name: /^Renewals, \d+ due or overdue$/ })).toBeVisible();
  await menu.getByRole('link', { name: /^Renewals/ }).click();
  await expect(page).toHaveURL(/\/admin\/renewals$/);

  const due = page.getByRole('tab', { name: /^Due/ });
  await expect(due).toHaveAttribute('aria-selected', 'true');
  const aarav = page
    .getByRole('listitem')
    .filter({ has: page.getByRole('link', { name: 'Aarav', exact: true }) });
  await expect(aarav).toContainText('Due');
  await expect(aarav).toContainText('7 days left');
  await expect(page.getByRole('link', { name: 'Meera', exact: true })).toHaveCount(0);
  expect(await noSideScroll(page)).toBe(true);

  await page.getByRole('tab', { name: /^Overdue/ }).click();
  await expect(page).toHaveURL(/view=overdue/);
  const meera = page
    .getByRole('listitem')
    .filter({ has: page.getByRole('link', { name: 'Meera', exact: true }) });
  await expect(meera).toContainText('Overdue');
  await expect(meera).toContainText(/Ended \d+ days? ago/);
  await expect(page.getByRole('link', { name: 'Aarav', exact: true })).toHaveCount(0);

  await page.getByRole('tab', { name: 'Lapsed' }).click();
  await expect(page.getByRole('link', { name: 'Rohan', exact: true })).toBeVisible();
  await expect(page.getByRole('listitem').filter({ hasText: 'Rohan' })).toContainText('Lapsed');
});

test('the WhatsApp and SMS links carry the encoded text and the taps are logged', async ({
  page,
}) => {
  await stubOutsideLinks(page);
  await loginPage(page, 'admin@boss.local');
  await page.goto('/admin/renewals');
  const aarav = page
    .getByRole('listitem')
    .filter({ has: page.getByRole('link', { name: 'Aarav', exact: true }) });

  const wa = aarav.getByRole('link', { name: 'WhatsApp Aarav' });
  const url = new URL((await wa.getAttribute('href'))!);
  expect(url.origin).toBe('https://wa.me');
  expect(url.pathname).toMatch(/^\/91\d{10}$/);
  const text = url.searchParams.get('text')!;
  expect(text).toMatch(/^Hi Aarav, your .+ membership at BOSS Fitness ends on .+\. Please renew/);
  expect(text).not.toMatch(/₹/);
  const sms = aarav.getByRole('link', { name: 'SMS Aarav' });
  expect(await sms.getAttribute('href')).toBe(
    `sms:+${url.pathname.slice(1)}?body=${encodeURIComponent(text)}`,
  );
  // The number is not on the screen, and not in our own URL.
  await expect(page.locator('body')).not.toContainText(url.pathname.slice(3));
  expect(page.url()).not.toContain(url.pathname.slice(3));

  // Opens in a new tab; the tap is logged and the line under the name changes.
  const popup = page.waitForEvent('popup');
  await wa.click();
  await (await popup).close();
  await expect(aarav).toContainText(/WhatsApp opened by Priya on /);
  await expect(page.locator('body')).not.toContainText(/delivered|messaged/i);
});

test('an SMS tap is logged, and a failed log is shown while the link still works', async ({
  page,
}) => {
  await loginPage(page, 'admin@boss.local');
  await page.goto('/admin/renewals?view=overdue');
  const meera = page
    .getByRole('listitem')
    .filter({ has: page.getByRole('link', { name: 'Meera', exact: true }) });
  // The sms: link has no handler in the test browser; keep the page where it is.
  await page.evaluate(() => document.addEventListener('click', (e) => e.preventDefault()));
  await meera.getByRole('link', { name: 'SMS Meera' }).click();
  await expect(meera).toContainText(/SMS opened by Priya on /);

  await page.route('**/api/admin/renewals/*/contacts', (route) => route.abort());
  await meera.getByRole('link', { name: 'SMS Meera' }).click();
  await expect(meera.getByRole('alert')).toContainText('could not be logged');
  await expect(meera.getByRole('link', { name: 'SMS Meera' })).toBeVisible();
});

test('Renew opens the membership sheet on the suggested date and focus returns to Renew', async ({
  page,
}) => {
  await loginPage(page, 'owner@boss.local');
  await page.goto('/admin/renewals');
  const renew = page.getByRole('button', { name: 'Renew Aarav' });
  await renew.click();
  const sheet = page.getByRole('dialog', { name: 'Renew membership for Aarav' });
  await expect(sheet.getByLabel('Starts on')).toHaveValue(/^\d{4}-\d{2}-\d{2}$/);
  await sheet.getByRole('button', { name: 'Cancel' }).click();
  await expect(sheet).toBeHidden();
  await expect(renew).toBeFocused();
});

test('only owner and admin reach Renewals; trainers and members do not see it', async ({
  page,
}) => {
  await loginPage(page, 'rahul@boss.local');
  await page.goto('/admin/renewals');
  await expect(page).toHaveURL(/\/trainer\//);
  await page.getByRole('button', { name: 'Menu' }).click();
  await expect(
    page.getByRole('dialog', { name: 'Menu' }).getByRole('link', { name: /Renewals/ }),
  ).toHaveCount(0);
  await page.context().clearCookies();
  await loginPage(page, 'aarav@boss.local');
  await page.goto('/admin/renewals');
  await expect(page).toHaveURL(/\/member\//);
});

test('the member sees the renewal reminder in Alerts and it opens Membership', async ({
  page,
  baseURL,
}) => {
  const aarav = await apiLogin(baseURL!, 'aarav@boss.local');
  const { items } = await aarav.get<{
    items: { type: string; payload: { stage: string } }[];
  }>('/notifications?limit=20');
  await aarav.dispose();
  test.skip(
    !items.some((n) => n.type === 'renewal_reminder'),
    'run the renewal sweep with --any-hour against this database first',
  );

  await loginPage(page, 'aarav@boss.local');
  await page.goto('/member/notifications');
  const reminder = page.getByRole('button', { name: /membership ends in 7 days/ });
  await expect(reminder).toContainText('Membership');
  await expect(page.locator('body')).not.toContainText('₹');
  await reminder.click();
  await expect(page).toHaveURL(/\/member\/membership$/);
  await expect(
    page.getByRole('status').filter({ hasText: /Renew at the front desk/ }),
  ).toBeVisible();
  // No renewal banner on Home (the owner removed it).
  await page.goto('/member/home');
  await expect(page.getByText(/Renew at the front desk|renewal/i)).toHaveCount(0);
});
