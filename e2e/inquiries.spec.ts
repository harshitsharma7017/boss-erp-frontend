import { expect, test, type Page } from '@playwright/test';
import { apiLogin, loginPage, todayIst, type ApiClient } from './api';

// Front-desk inquiries on a phone (390 px). Needs the API seeded today (six inquiries, due count 2).
// The duplicate test links the seeded "Kabir S." inquiry, so it passes once per seed: re-seed to repeat.
test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });
test.describe.configure({ mode: 'serial' });

const rand = () => Math.random().toString(36).slice(2, 8);
/** A mobile that is valid (starts 6-9) and not in the seed (+9190001000NN, +9190000000NN). */
const mobile = () => `97${String(Math.floor(Math.random() * 1e8)).padStart(8, '0')}`;

async function removeInquiry(api: ApiClient, id: string) {
  const jar = await api.ctx.storageState();
  const csrf = jar.cookies.find((c) => c.name === 'csrf')?.value ?? '';
  await api.ctx.fetch(`/api/admin/inquiries/${id}`, {
    method: 'DELETE',
    headers: { 'X-CSRF-Token': csrf },
  });
}

/** Fills the enrol sheet (first name and mobile come from the inquiry) and submits it. */
async function enrollWith(page: Page, email: string) {
  await page.getByRole('button', { name: 'Enroll', exact: true }).click();
  const sheet = page.getByRole('dialog', { name: 'Enroll as member' });
  await sheet.getByLabel('Email (used to sign in)').fill(email);
  await sheet.getByLabel('Gender').selectOption({ label: 'Male' });
  await sheet.getByLabel('Date of birth').fill('1995-05-05');
  await sheet.getByRole('button', { name: 'Enroll member' }).click();
  return sheet;
}

test('admin pipeline: due list, new inquiry, follow-up, enrol, and the new member signs in', async ({
  page,
  browser,
  baseURL,
}) => {
  const name = `E2E Prospect ${rand()}`;
  const email = `e2e.${rand()}@example.com`;
  const owner = await apiLogin(baseURL!, 'owner@boss.local');
  let inquiryId = '';
  try {
    await loginPage(page, 'admin@boss.local');

    // The drawer shows the due count; Due lists Ananya (Today) and Karan (Overdue).
    await page.getByRole('button', { name: 'Menu' }).click();
    await page
      .getByRole('dialog', { name: 'Menu' })
      .getByRole('link', { name: 'Inquiries, 2 due' })
      .click();
    await expect(page).toHaveURL(/\/admin\/inquiries$/);
    const due = page.getByRole('tabpanel');
    await expect(due.getByRole('listitem').filter({ hasText: 'Ananya' })).toContainText('Today');
    const karan = due.getByRole('listitem').filter({ hasText: 'Karan' });
    await expect(karan).toContainText('Overdue');
    await expect(karan).toContainText('Follow-up');

    // A new inquiry due today joins Due.
    await page.getByRole('button', { name: 'New inquiry' }).click();
    const form = page.getByRole('dialog', { name: 'New inquiry' });
    await form.getByLabel('Name', { exact: true }).fill(name);
    await form.getByLabel('Mobile number').fill(mobile());
    await form.getByLabel('Source').selectOption({ label: 'Walk-in' });
    await form.getByLabel('Follow up on').fill(todayIst());
    await form.getByRole('button', { name: 'Save inquiry' }).click();
    await expect(page).toHaveURL(/\/admin\/inquiries\/[0-9a-f]{24}$/);
    inquiryId = page.url().split('/').pop()!;
    await expect(page.getByRole('region', { name })).toContainText('New');
    await page.goto('/admin/inquiries');
    await expect(page.getByRole('listitem').filter({ hasText: name })).toContainText('Today');

    // A follow-up for tomorrow takes it out of Due; it is in Open as Follow-up.
    await page.getByRole('link', { name }).click();
    const followUp = page.getByRole('region', { name: 'Add follow-up' });
    await followUp.getByLabel('Note').fill('Called, coming on Monday');
    await followUp.getByRole('button', { name: 'Save follow-up' }).click();
    await expect(followUp.getByText('Follow-up saved')).toBeVisible();
    await expect(page.getByRole('region', { name: 'History' })).toContainText(
      'Called, coming on Monday',
    );
    await page.goto('/admin/inquiries');
    await expect(page.getByRole('listitem').filter({ hasText: 'Ananya' })).toBeVisible();
    await expect(page.getByRole('link', { name })).toHaveCount(0);
    await page.getByRole('tab', { name: 'Open' }).click();
    const open = page.getByRole('listitem').filter({ hasText: name });
    await expect(open).toContainText('Follow-up');

    // Enrol: the temporary password is shown once.
    await open.getByRole('link', { name }).click();
    await enrollWith(page, email);
    const reveal = page.getByRole('status', { name: 'Temporary password' });
    await expect(reveal).toContainText(email);
    const password = (await reveal.locator('code').textContent())!.trim();
    expect(password.length).toBeGreaterThanOrEqual(10);
    await reveal.getByRole('button', { name: 'Done' }).click();
    await expect(page.getByText(password)).toHaveCount(0);
    await page.reload();
    await expect(page.getByText(password)).toHaveCount(0);
    await expect(page.getByRole('region', { name })).toContainText('Enrolled');

    // The new member signs in with it and must change it.
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const member = await context.newPage();
    await member.goto('/login');
    await member.getByLabel('Email').fill(email);
    await member.getByLabel('Password', { exact: true }).fill(password);
    await member.getByRole('button', { name: 'Sign in' }).click();
    await expect(member.getByRole('heading', { name: 'Change password' })).toBeVisible();
    await context.close();
  } finally {
    // Leave the seed as found: suspend the new member and delete the inquiry.
    const { users } = await owner.get<{ users: { id: string; email: string }[] }>('/users');
    const created = users.find((u) => u.email === email);
    if (created) await owner.send('POST', `/users/${created.id}/suspend`);
    if (inquiryId) await removeInquiry(owner, inquiryId);
    await owner.dispose();
  }
});

test('duplicate: the seeded Kabir inquiry matches a member, and Link enrols it as theirs', async ({
  page,
}) => {
  await loginPage(page, 'admin@boss.local');
  await page.goto('/admin/inquiries?view=open');
  await page.getByRole('link', { name: 'Kabir S.' }).click();
  await expect(
    page.getByText('Kabir is already a member with this mobile or email.'),
  ).toBeVisible();

  const sheet = await enrollWith(page, `e2e.${rand()}@example.com`);
  const alert = sheet.getByRole('alert');
  await expect(alert).toContainText('Kabir is already a member.');
  await alert.getByRole('button', { name: 'Link to Kabir' }).click();
  await expect(page.getByText('Linked to Kabir.')).toBeVisible();

  await page.goto('/admin/inquiries?view=enrolled');
  await expect(page.getByRole('link', { name: 'Kabir S.' })).toBeVisible();
});

test('lost: an inquiry marked lost with a reason is in Lost', async ({ page, baseURL }) => {
  const name = `E2E Lost ${rand()}`;
  const owner = await apiLogin(baseURL!, 'owner@boss.local');
  const { inquiry } = await owner.send<{ inquiry: { id: string } }>('POST', '/admin/inquiries', {
    clientId: crypto.randomUUID(),
    name,
    phone: `+91${mobile()}`,
    source: 'phone',
    followUpOn: todayIst(),
  });
  try {
    await loginPage(page, 'admin@boss.local');
    await page.goto(`/admin/inquiries/${inquiry.id}`);
    await page.getByRole('button', { name: 'Mark lost' }).click();
    const sheet = page.getByRole('dialog', { name: 'Mark lost' });
    await expect(sheet).toContainText('Lost inquiries are deleted after 180 days.');
    await sheet.getByRole('radio', { name: 'Price' }).check();
    await sheet.getByRole('button', { name: 'Mark lost' }).click();
    await expect(page.getByRole('region', { name })).toContainText('Lost: Price');
    // A lost inquiry is read-only.
    await expect(page.getByRole('button', { name: 'Mark lost' })).toHaveCount(0);
    await expect(page.getByRole('region', { name: 'Add follow-up' })).toHaveCount(0);

    await page.goto('/admin/inquiries?view=lost');
    await expect(page.getByRole('listitem').filter({ hasText: name })).toContainText('Lost');
  } finally {
    await removeInquiry(owner, inquiry.id);
    await owner.dispose();
  }
});

test('RBAC: a trainer and a member never reach inquiries', async ({ page, baseURL }) => {
  await loginPage(page, 'rahul@boss.local');
  await page.goto('/admin/inquiries');
  await expect(page).toHaveURL(/\/trainer\/overview$/);
  expect(await (await page.request.get('/api/admin/inquiries')).status()).toBe(403);

  const member = await apiLogin(baseURL!, 'aarav@boss.local');
  try {
    expect((await member.ctx.get('/api/admin/inquiries')).status()).toBe(403);
    expect((await member.ctx.get('/api/admin/inquiries/due-count')).status()).toBe(403);
  } finally {
    await member.dispose();
  }
});
