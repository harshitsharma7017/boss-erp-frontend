import { expect, test } from '@playwright/test';
import { apiLogin } from './api';

// Never touches seeded users: the owner creates a throwaway member through the API (so its
// temporary password is known), and the test suspends it afterwards.
test('a member opens Profile and changes the password using the temporary one', async ({
  page,
  baseURL,
}) => {
  const owner = await apiLogin(baseURL!, 'owner@boss.local');
  const phone = `+919${String(Date.now()).slice(-9)}`;
  const email = `e2e-profile-${Date.now()}@boss.local`;
  const created = await owner.send<{ user: { id: string }; temporaryPassword: string }>(
    'POST',
    '/users',
    { email, firstName: 'Zed', role: 'member', phone },
  );
  const next = 'e2e-brand-new-passphrase';
  try {
    await page.goto('/login');
    await page.getByLabel('Email').fill(email);
    await page.getByLabel('Password', { exact: true }).fill(created.temporaryPassword);
    await page.getByRole('button', { name: 'Sign in' }).click();
    // Forced flow still works.
    await expect(page).toHaveURL(/\/change-password$/);
    await page.getByLabel('Current (temporary) password').fill(created.temporaryPassword);
    await page.getByLabel('New password', { exact: true }).fill('e2e-first-passphrase');
    await page.getByLabel('Confirm new password', { exact: true }).fill('e2e-first-passphrase');
    await page.getByRole('button', { name: 'Change password' }).click();
    await expect(page).toHaveURL(/\/member\/buddy$/);

    await page.getByRole('link', { name: 'Zed, open profile' }).click();
    await expect(page).toHaveURL(/\/member\/profile$/);
    await expect(page.getByText(email)).toBeVisible();
    await expect(page.getByText(phone.replace(/^\+91(\d{5})(\d{5})$/, '+91 $1 $2'))).toBeVisible();
    await page.getByRole('button', { name: 'Change number' }).click();
    await page.getByLabel('Mobile number (10 digits)').fill('9123456780');
    await page.getByRole('button', { name: 'Save number' }).click();
    await expect(page.getByText('+91 91234 56780')).toBeVisible();

    await page.getByLabel('Current password', { exact: true }).fill('wrong-password-here');
    await page.getByLabel('New password', { exact: true }).fill(next);
    await page.getByLabel('Confirm new password', { exact: true }).fill(next);
    await page.getByRole('button', { name: 'Change password' }).click();
    await expect(page.getByText('Current password is incorrect')).toBeVisible();

    await page.getByLabel('Current password', { exact: true }).fill('e2e-first-passphrase');
    await page.getByRole('button', { name: 'Change password' }).click();
    await expect(page.getByText(/Password changed/)).toBeVisible();
    await expect(page).toHaveURL(/\/member\/profile$/); // still signed in
  } finally {
    await owner.send('POST', `/users/${created.user.id}/suspend`);
    await owner.dispose();
  }
});
