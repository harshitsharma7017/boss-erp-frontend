import { expect, test } from '@playwright/test';
import { apiLogin, loginPage, todayIst } from './api';

declare global {
  interface Window {
    __bossE2E?: { scan: (payload: string) => Promise<void> };
  }
}

type StaffCheckIns = { items: { id: string; voided: boolean; member: { firstName: string } }[] };

// Diya has no seeded check-ins. The test voids her check-in afterwards (audited), which frees
// the day again, so it can run repeatedly. Serial: one member, one day.
test.describe.configure({ mode: 'serial' });

test('a member checks in once a day by scanning the desk code', async ({ page, baseURL }) => {
  const admin = await apiLogin(baseURL!, 'admin@boss.local');
  const voidDiya = async () => {
    const list = await admin.get<StaffCheckIns>(`/check-ins?date=${todayIst()}`);
    for (const c of list.items.filter((x) => x.member.firstName === 'Diya' && !x.voided))
      await admin.send('POST', `/check-ins/${c.id}/void`, { reason: 'e2e cleanup' });
  };
  try {
    await voidDiya();
    await loginPage(page, 'diya@boss.local');
    await page
      .getByRole('region', { name: 'Quick actions' })
      .getByRole('link', { name: 'Check in' })
      .click();
    await expect(page.getByRole('heading', { name: 'Check in', exact: true })).toBeVisible();
    await page.waitForFunction(() => window.__bossE2E !== undefined);

    // The trainer's gym code is refused with a clear message.
    const owner = await apiLogin(baseURL!, 'owner@boss.local');
    const gym = await owner.get<{ payload: string }>('/attendance/qr');
    await owner.dispose();
    await page.evaluate((qr) => window.__bossE2E!.scan(qr), gym.payload);
    await expect(page.getByText('That is the staff code.', { exact: false })).toBeVisible();

    const { payload } = await admin.get<{ payload: string }>('/check-ins/display-qr');
    await page.evaluate((qr) => window.__bossE2E!.scan(qr), payload);
    await expect(page.getByText(/^Checked in at /)).toBeVisible();
    await expect(page.getByText('Streak: 1 day')).toBeVisible();

    // A second scan the same day is not a second check-in.
    const again = await admin.get<{ payload: string }>('/check-ins/display-qr');
    await page.evaluate((qr) => window.__bossE2E!.scan(qr), again.payload);
    await expect(page.getByText(/^You already checked in today at /)).toBeVisible();

    // Staff see it on Attendance → Members.
    const list = await admin.get<StaffCheckIns>(`/check-ins?date=${todayIst()}`);
    expect(list.items.filter((c) => c.member.firstName === 'Diya' && !c.voided)).toHaveLength(1);
  } finally {
    await voidDiya();
    await admin.dispose();
  }
});

test('staff see member check-ins and open the desk screen', async ({ page }) => {
  // Ishaan's seeded voided row is shown struck through; the screen and kiosk open for the owner.
  await loginPage(page, 'owner@boss.local');
  await page.goto('/admin/attendance?tab=members');
  await expect(page.getByRole('tab', { name: 'Members' })).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByText('Voided').first()).toBeVisible();
  await page.goto('/admin/check-in-display');
  await expect(page.getByRole('img', { name: 'Member check-in code' })).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Primary' })).toHaveCount(0);
});
