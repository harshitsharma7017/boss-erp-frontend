import { expect, test, type Page } from '@playwright/test';
import { PASSWORD, apiLogin, restoreEntry, todayIst, trainerId, type Week } from './api';

// Needs the seeded API (seeded today so the seeded week is this week). Serial: it swaps two
// entries and puts them back.
test.describe.configure({ mode: 'serial' });

async function login(page: Page, email: string) {
  await page.goto('/login');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Sign in' }).click();
}

test('R-08: a trainer asks for a swap, the owner sees the impact and approves, the grid changes', async ({
  page,
  browser,
  baseURL,
}) => {
  const today = todayIst();
  const owner = await apiLogin(baseURL!, 'owner@boss.local');
  const vikramApi = await apiLogin(baseURL!, 'vikram@boss.local');
  const week = await owner.get<Week>('/roster');
  const vikram = trainerId(week, 'Vikram');
  const sana = trainerId(week, 'Sana');
  const original = {
    vikram: week.entries.find((e) => e.trainerId === vikram && e.date === today)!,
    sana: week.entries.find((e) => e.trainerId === sana && e.date === today)!,
  };
  expect(original.vikram.shiftCode).not.toBe(original.sana.shiftCode);

  try {
    // Clear leftovers from an earlier failed run.
    const mine = await vikramApi.get<{ requests: { id: string; status: string }[] }>(
      '/requests/mine',
    );
    for (const r of mine.requests.filter((x) => x.status === 'pending')) {
      await vikramApi.send('POST', `/requests/${r.id}/cancel`);
    }

    // Vikram asks to swap today with Sana.
    await login(page, 'vikram@boss.local');
    await page.getByRole('link', { name: 'Requests', exact: true }).click();
    await page.getByRole('link', { name: 'New request' }).click();
    await page.getByLabel('Swap with').selectOption({ label: 'Sana' });
    await page.getByLabel(/Reason/).fill('Family event');
    await page.getByRole('button', { name: 'Send request' }).click();
    await expect(page).toHaveURL(/\/trainer\/requests$/);
    await expect(page.getByText('Pending')).toBeVisible();

    // The owner reviews the impact and approves.
    const ownerPage = await (await browser.newContext()).newPage();
    await login(ownerPage, 'owner@boss.local');
    await ownerPage.getByRole('link', { name: 'Swap & Day-off' }).click();
    await ownerPage.getByRole('button', { name: /^Approve: Vikram/ }).click();
    const sheet = ownerPage.getByRole('dialog');
    await expect(sheet.getByText('What changes')).toBeVisible();
    await expect(sheet.getByRole('rowheader', { name: 'Vikram' })).toBeVisible();
    await expect(sheet.getByRole('rowheader', { name: 'Sana' })).toBeVisible();
    await expect(sheet.getByText(/ h → .* h/).first()).toBeVisible();
    await sheet.getByRole('button', { name: 'Approve request' }).click();
    await expect(ownerPage.getByRole('status')).toContainText('Request approved');

    // The grid now shows the days exchanged.
    await ownerPage.getByRole('link', { name: 'Weekly Roster' }).click();
    const cell = (id: string) => ownerPage.locator(`#cell-${id}-${today}`);
    await expect(cell(vikram)).toHaveAccessibleName(
      new RegExp(`: ${shiftName(original.sana.shiftCode)}$`),
    );
    await expect(cell(sana)).toHaveAccessibleName(
      new RegExp(`: ${shiftName(original.vikram.shiftCode)}$`),
    );

    // Vikram sees it approved.
    await page.getByRole('link', { name: 'Requests', exact: true }).click();
    await page.reload();
    await expect(page.getByText('Approved').first()).toBeVisible();
  } finally {
    await restoreEntry(owner, original.vikram);
    await restoreEntry(owner, original.sana);
    await owner.dispose();
    await vikramApi.dispose();
  }
});

const shiftName = (code: string) =>
  ({ MORNING: 'Morning', EVENING: 'Evening', SPLIT: 'Split', OFF: 'Off', CUSTOM: 'Custom' })[code]!;
