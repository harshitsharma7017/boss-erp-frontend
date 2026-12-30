import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { apiLogin, loginPage, PASSWORD, type ApiClient } from './api';

// Needs the seeded API. Aarav's seed diary: breakfast (Poha, Masala chai) and a photo-estimated
// lunch, 1,000 kcal of 2,000, and a dinner yesterday. The photo flow needs the stub estimator and
// never reaches Google: start the API with DIET_AI_STUB=true and GEMINI_API_KEY empty.

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

interface DayView {
  meals: { id: string; customLabel: string | null }[];
  ai: { mode: 'on' | 'off' | 'stub' };
}

/** Removes the meals this spec added (by label), so a failed run leaves the seed as it was. */
async function sweep(api: ApiClient, label: string) {
  const day = await api.get<DayView>('/diet/day');
  for (const m of day.meals) {
    if (m.customLabel?.startsWith(label)) await api.send('DELETE', `/diet/meals/${m.id}`);
  }
}

async function openDiet(page: Page) {
  await page.getByRole('button', { name: 'Menu' }).click();
  await page.getByRole('dialog', { name: 'Menu' }).getByRole('link', { name: 'Diet' }).click();
  await expect(page).toHaveURL(/\/member\/diet$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Diet' })).toBeAttached();
}

test('a member logs a meal by hand and Home follows; deleting it puts Home back', async ({
  page,
  baseURL,
}) => {
  const label = `E2E snack ${Date.now()}`;
  const aarav = await apiLogin(baseURL!, 'aarav@boss.local');
  try {
    await loginPage(page, 'aarav@boss.local');
    await openDiet(page);

    const summary = page.getByRole('region', { name: 'Diet' });
    await expect(summary.getByRole('img', { name: /^1,000 kcal left/ })).toBeVisible();
    const breakfast = page.getByRole('region', { name: 'Breakfast' });
    await expect(breakfast.getByText('Poha, Masala chai')).toBeVisible();
    await expect(page.getByRole('region', { name: 'Lunch' }).getByText('Estimate')).toBeVisible();

    await page.getByRole('button', { name: 'Add to Other' }).click();
    const sheet = page.getByRole('dialog', { name: 'Add a meal' });
    await expect(sheet.getByRole('radio', { name: 'Other' })).toBeChecked();
    await sheet.getByLabel('Meal name').fill(label);
    await sheet.getByRole('button', { name: 'Add by hand' }).click();
    await sheet.getByLabel('Name').fill('Protein shake');
    await sheet.getByLabel('kcal', { exact: true }).fill('200');
    await sheet.getByLabel('Protein g').fill('25');
    await sheet.getByRole('button', { name: 'Save' }).click();
    await expect(sheet).toBeHidden();

    const other = page.getByRole('region', { name: 'Other' });
    await expect(other.getByText(label)).toBeVisible();
    await expect(summary.getByRole('img', { name: /^800 kcal left/ })).toBeVisible();

    // Home reads the same numbers.
    await page.goto('/member/home');
    const nutrition = page.getByRole('region', { name: 'Nutrition today' });
    await expect(nutrition.getByRole('img', { name: /^800 kcal left/ })).toBeVisible();
    await expect(nutrition.getByRole('link', { name: 'Open diet' })).toHaveAttribute(
      'href',
      '/member/diet',
    );

    await nutrition.getByRole('link', { name: 'Open diet' }).click();
    await page.getByRole('button', { name: new RegExp(label) }).click();
    const meal = page.getByRole('dialog', { name: label });
    await meal.getByRole('button', { name: 'Delete' }).click();
    await meal.getByRole('button', { name: 'Yes, delete' }).click();
    await expect(meal).toBeHidden();
    await expect(summary.getByRole('img', { name: /^1,000 kcal left/ })).toBeVisible();

    await page.goto('/member/home');
    await expect(
      page
        .getByRole('region', { name: 'Nutrition today' })
        .getByRole('img', { name: /^1,000 kcal left/ }),
    ).toBeVisible();
  } finally {
    await sweep(aarav, 'E2E snack');
    await aarav.dispose();
  }
});

test('the date switcher shows yesterday, is read-only only past the window, and cannot go forward from today', async ({
  page,
}) => {
  await loginPage(page, 'aarav@boss.local');
  await page.goto('/member/diet');
  await expect(page.getByText('Today', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Next day' })).toBeDisabled();
  await page.getByRole('button', { name: 'Previous day' }).click();
  await expect(page).toHaveURL(/\/member\/diet\?date=\d{4}-\d{2}-\d{2}$/);
  await expect(page.getByText('Yesterday', { exact: true })).toBeVisible();
  await expect(page.getByText('Paneer bhurji with 2 roti')).toBeVisible();
  // Yesterday is inside the 7-day window: Add stays.
  await expect(page.getByRole('button', { name: 'Add to Dinner' })).toBeVisible();
  await page.getByRole('button', { name: 'Next day' }).click();
  await expect(page).toHaveURL(/\/member\/diet$/);
});

test.describe('photo estimate (stub estimator only)', () => {
  test('consent, review, edit and save a photo meal; delete it', async ({ page, baseURL }) => {
    const aarav = await apiLogin(baseURL!, 'aarav@boss.local');
    const mode = (await aarav.get<DayView>('/diet/day')).ai.mode;
    await aarav.dispose();
    test.skip(
      mode !== 'stub',
      'needs a backend with DIET_AI_STUB=true and no GEMINI_API_KEY; the spec never calls Google',
    );

    // A throwaway adult member, so the seed's consent state is untouched.
    const owner = await apiLogin(baseURL!, 'owner@boss.local');
    const stamp = `${Date.now()}${Math.floor(Math.random() * 100)}`;
    const email = `e2e-diet-${stamp}@boss.local`;
    const created = await owner.send<{ user: { id: string }; temporaryPassword: string }>(
      'POST',
      '/users',
      {
        email,
        firstName: 'Dina',
        role: 'member',
        phone: `+919${stamp.slice(-9)}`,
        dateOfBirth: '1995-05-05',
      },
    );
    const password = `${PASSWORD}-x1`;
    try {
      await page.goto('/login');
      await page.getByLabel('Email').fill(email);
      await page.getByLabel('Password', { exact: true }).fill(created.temporaryPassword);
      await page.getByRole('button', { name: 'Sign in' }).click();
      await expect(page).toHaveURL(/\/change-password$/);
      await page
        .getByLabel('Current (temporary) password', { exact: true })
        .fill(created.temporaryPassword);
      await page.getByLabel('New password', { exact: true }).fill(password);
      await page.getByLabel('Confirm new password', { exact: true }).fill(password);
      await page.getByRole('button', { name: 'Change password' }).click();
      await expect(page).toHaveURL(/\/member\/home$/);

      await page.goto('/member/diet');
      await expect(page.getByRole('img', { name: /^2,000 kcal left/ })).toBeVisible();
      await page.getByRole('button', { name: 'Add to Lunch' }).click();
      const sheet = page.getByRole('dialog', { name: 'Add a meal' });
      await expect(sheet.getByRole('radio', { name: 'Lunch' })).toBeChecked();
      await sheet
        .locator('input[type="file"]')
        .setInputFiles(path.join(import.meta.dirname, 'fixtures', 'photo.jpg'));

      const consent = page.getByRole('dialog', { name: 'Photo meal estimates' });
      await expect(consent).toBeVisible();
      await consent.getByRole('button', { name: 'Agree and continue' }).click();

      await expect(sheet.getByText(/AI estimate\. Check the items/)).toBeVisible({
        timeout: 30_000,
      });
      const first = sheet.getByRole('group', { name: /^Item 1/ });
      await first.getByLabel('kcal', { exact: true }).fill('999');
      await sheet.getByRole('button', { name: 'Save' }).click();
      await expect(sheet).toBeHidden();

      const lunch = page.getByRole('region', { name: 'Lunch' });
      await expect(lunch.getByText('Edited')).toBeVisible();
      await expect(lunch.locator('img[width="56"]')).toBeVisible();
      await expect(page.getByText(/Photo values are estimates/)).toBeVisible();

      await lunch.getByRole('button', { name: /Edited/ }).click();
      const meal = page.getByRole('dialog', { name: 'Lunch' });
      await meal.getByRole('button', { name: 'Delete' }).click();
      await meal.getByRole('button', { name: 'Yes, delete' }).click();
      await expect(meal).toBeHidden();
      await expect(lunch.getByText('Nothing logged')).toBeVisible();
      await expect(page.getByRole('img', { name: /^2,000 kcal left/ })).toBeVisible();
    } finally {
      await owner.send('POST', `/users/${created.user.id}/suspend`);
      await owner.dispose();
    }
  });
});
