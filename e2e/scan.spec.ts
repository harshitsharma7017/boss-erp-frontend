import { expect, test, type Page } from '@playwright/test';
import {
  PASSWORD,
  apiLogin,
  istMinutes,
  restoreEntry,
  todayIst,
  trainerId,
  type Week,
} from './api';

declare global {
  interface Window {
    __bossE2E?: { scan: (payload: string) => Promise<void> };
  }
}

// Needs the seeded API. The scan hook window.__bossE2E exists only because the Playwright web
// server sets VITE_E2E_HOOKS=true. Serial: it edits Neha's entry for today and puts it back.
test.describe.configure({ mode: 'serial' });

const hhmm = (min: number) =>
  `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;

async function login(page: Page, email: string) {
  await page.goto('/login');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Sign in' }).click();
}

test('R-11: a trainer scanning after the start of the shift is checked in as late', async ({
  page,
  baseURL,
}) => {
  const now = istMinutes();
  // The shift starts on the 30-minute floor of (now - 1 minute); needs time left in the day.
  test.skip(now >= 23 * 60 || now < 1, 'Needs IST time between 00:01 and 23:00');
  const start = Math.floor((now - 1) / 30) * 30;

  const owner = await apiLogin(baseURL!, 'owner@boss.local');
  const { payload } = await owner.get<{ payload: string; svg: string }>('/attendance/qr');
  const week = await owner.get<Week>('/roster');
  const neha = trainerId(week, 'Neha');
  const today = todayIst();
  const original = week.entries.find((e) => e.trainerId === neha && e.date === today)!;

  try {
    await owner.send('PUT', '/roster/entries', {
      trainerId: neha,
      date: today,
      shiftCode: 'CUSTOM',
      segments: [{ start: hhmm(start), end: '23:30' }],
    });

    await login(page, 'neha@boss.local');
    await page.getByRole('link', { name: 'Scan' }).click();
    await expect(page.getByRole('heading', { name: 'Check in', exact: true })).toBeVisible();
    await page.waitForFunction(() => window.__bossE2E !== undefined);
    await page.evaluate((qr) => window.__bossE2E!.scan(qr), payload);
    await expect(page.getByText(/Checked in, \d+ minutes? late/)).toBeVisible();
    await expect(page.getByText(new RegExp(`Custom ${hhmm(start)}`))).toBeVisible();
  } finally {
    await restoreEntry(owner, original);
    await owner.dispose();
  }
});
