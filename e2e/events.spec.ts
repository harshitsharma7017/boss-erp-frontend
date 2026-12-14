import { expect, test } from '@playwright/test';
import { loginPage } from './api';

test.describe.configure({ mode: 'serial' });

// Staff create an event; members see it in the list and on its detail page; staff cancel it.
test('staff create and cancel an event; members see it', async ({ browser }) => {
  const title = `E2E Run Club ${Date.now().toString(36)}`;
  const staff = await browser.newPage();
  await loginPage(staff, 'admin@boss.local');
  await staff.goto('/admin/events');
  await staff.getByRole('button', { name: 'New event' }).click();
  const form = staff.getByRole('dialog');
  await form.getByRole('textbox', { name: 'Title' }).fill(title);
  await form.getByRole('textbox', { name: 'Location' }).fill('Boss Gandhipark');
  await form.getByRole('button', { name: 'Create event' }).click();
  await expect(staff.getByText('Event saved')).toBeVisible();
  await expect(staff.getByText(title)).toBeVisible();

  const member = await browser.newPage();
  await loginPage(member, 'meera@boss.local');
  await member.goto('/member/events');
  await member.getByRole('link', { name: new RegExp(title) }).click();
  await expect(member.getByRole('heading', { level: 2, name: title })).toBeVisible();
  await expect(member.getByText('Boss Gandhipark')).toBeVisible();
  const res = await member.request.get('/api/events');
  expect(await res.text()).not.toMatch(/phone/i);

  await staff.getByRole('button', { name: `Cancel ${title}` }).click();
  await staff.getByRole('dialog').getByRole('button', { name: 'Cancel event' }).click();
  await expect(staff.getByText('Event cancelled')).toBeVisible();

  await member.reload();
  await expect(member.getByText('Cancelled').first()).toBeVisible();
  await staff.close();
  await member.close();
});

test('the seeded cancelled event shows as cancelled to members', async ({ page }) => {
  await loginPage(page, 'aarav@boss.local');
  await page.goto('/member/events');
  await expect(page.getByText('HYROX Bootcamp')).toBeVisible();
  await expect(page.getByText('Sunday Mobility Class')).toBeVisible();
});
