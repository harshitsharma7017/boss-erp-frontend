import { expect, test } from '@playwright/test';
import { PASSWORD, apiLogin } from './api';

// Creates a custom shift type, assigns it to a throwaway trainer in the roster, deletes (archives)
// the type, and checks the roster entry still shows its name. Seeded users and entries are not touched.
test('create a shift, assign it, delete it: the roster entry keeps its name', async ({
  page,
  baseURL,
}) => {
  const owner = await apiLogin(baseURL!, 'owner@boss.local');
  const stamp = Date.now();
  const first = `Zoe${String(stamp).slice(-5)}`;
  const trainer = await owner.send<{ user: { id: string } }>('POST', '/users', {
    email: `e2e-shift-${stamp}@boss.local`,
    firstName: first,
    role: 'trainer',
    phone: `+919${String(stamp).slice(-9)}`,
  });
  const name = `Late ${String(stamp).slice(-4)}`;
  try {
    await page.goto('/login');
    await page.getByLabel('Email').fill('owner@boss.local');
    await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
    await page.getByRole('button', { name: 'Sign in' }).click();
    await page.waitForURL((u) => !u.pathname.startsWith('/login'));

    // Create
    await page.goto('/admin/shift-settings');
    await page.getByRole('button', { name: 'Create shift' }).click();
    const form = page.getByRole('form', { name: 'Create shift' });
    await form.getByLabel('Name').fill(name);
    await form.getByLabel('Colour').selectOption('teal');
    await form.getByLabel('Segment 1: Start').selectOption('12:00');
    await form.getByLabel('Segment 1: End').selectOption('18:00');
    await form.getByRole('button', { name: 'Create shift' }).click();
    await expect(page.getByRole('region', { name })).toBeVisible();

    // Assign in the roster (this week, today's column)
    await page.goto('/admin/roster');
    await page
      .getByRole('button', { name: new RegExp(`^${first}, .*: Unassigned$|^${first}, .*: .*`) })
      .first()
      .click();
    await page.getByRole('dialog').getByLabel(name).check();
    await page.getByRole('dialog').getByRole('button', { name: 'Save' }).click();
    await expect(
      page.getByRole('button', { name: new RegExp(`^${first}, .*: ${name}$`) }),
    ).toBeVisible();

    // Delete (archive)
    await page.goto('/admin/shift-settings');
    await page.getByRole('region', { name }).getByRole('button', { name: 'Delete' }).click();
    await expect(page.getByRole('dialog')).toContainText('keep their name, times and hours');
    await page.getByRole('dialog').getByRole('button', { name: 'Delete shift' }).click();
    await expect(page.getByRole('region', { name })).toHaveCount(0);

    // The roster entry still shows the name; the picker no longer offers the type.
    await page.goto('/admin/roster');
    const cell = page.getByRole('button', { name: new RegExp(`^${first}, .*: ${name}$`) });
    await expect(cell).toBeVisible();
    await cell.click();
    await expect(page.getByRole('dialog').getByLabel(name)).toHaveCount(0);
  } finally {
    const week = await owner.get<{ entries: { trainerId: string; date: string }[] }>('/roster');
    for (const e of week.entries.filter((x) => x.trainerId === trainer.user.id)) {
      await owner.send('DELETE', `/roster/entries/${e.trainerId}/${e.date}`);
    }
    await owner.send('POST', `/users/${trainer.user.id}/suspend`);
    await owner.dispose();
  }
});
