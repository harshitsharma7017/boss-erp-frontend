import { deflateSync } from 'node:zlib';
import { expect, test, type Page } from '@playwright/test';
import { apiLogin, type ApiClient } from './api';

// Never touches seeded users: the owner creates a throwaway member through the API (so its
// temporary password is known), and the test suspends it afterwards.
async function createMember(owner: ApiClient) {
  const stamp = `${Date.now()}${Math.floor(Math.random() * 100)}`;
  const phone = `+919${stamp.slice(-9)}`;
  const email = `e2e-profile-${stamp}@boss.local`;
  const created = await owner.send<{ user: { id: string }; temporaryPassword: string }>(
    'POST',
    '/users',
    { email, firstName: 'Zed', role: 'member', phone },
  );
  return { id: created.user.id, email, phone, temp: created.temporaryPassword };
}

/** Signs in with the temporary password and completes the forced change. */
async function firstSignIn(page: Page, m: { email: string; temp: string }, password: string) {
  await page.goto('/login');
  await page.getByLabel('Email').fill(m.email);
  await page.getByLabel('Password', { exact: true }).fill(m.temp);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(/\/change-password$/);
  await page.getByLabel('Current (temporary) password', { exact: true }).fill(m.temp);
  await page.getByLabel('New password', { exact: true }).fill(password);
  await page.getByLabel('Confirm new password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Change password' }).click();
  await expect(page).toHaveURL(/\/member\/home$/);
}

/** A solid-colour RGB PNG, built by hand so the test needs no image library. */
function png(size: number): Buffer {
  const crcTable = Array.from({ length: 256 }, (_, n) => {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    return c >>> 0;
  });
  const crc = (buf: Buffer) => {
    let c = 0xffffffff;
    for (const b of buf) c = crcTable[(c ^ b) & 0xff]! ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };
  const chunk = (type: string, data: Buffer) => {
    const body = Buffer.concat([Buffer.from(type), data]);
    const out = Buffer.alloc(body.length + 8);
    out.writeUInt32BE(data.length, 0);
    body.copy(out, 4);
    out.writeUInt32BE(crc(body), body.length + 4);
    return out;
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr.set([8, 2, 0, 0, 0], 8); // 8-bit RGB
  const row = Buffer.concat([Buffer.from([0]), Buffer.alloc(size * 3, 0x9a)]);
  const raw = Buffer.concat(Array.from({ length: size }, () => row));
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

test('a member opens Profile, edits the number and changes the password using the temporary one', async ({
  page,
  baseURL,
}) => {
  const owner = await apiLogin(baseURL!, 'owner@boss.local');
  const m = await createMember(owner);
  // Starts with 8 so it can never equal the +919... number above; unique per run (phones are unique).
  const newLocal = '8' + String(Date.now()).slice(-9);
  const next = 'e2e-brand-new-passphrase';
  try {
    await firstSignIn(page, m, 'e2e-first-passphrase');

    await page.getByRole('link', { name: 'Zed, open profile' }).click();
    await expect(page).toHaveURL(/\/member\/profile$/);
    await expect(page.getByText(m.email)).toBeVisible();
    await expect(
      page.getByText(m.phone.replace(/^\+91(\d{5})(\d{5})$/, '+91 $1 $2')),
    ).toBeVisible();
    // The check-in heatmap lives here now: 84 days for the last 12 weeks.
    await expect(page.getByRole('heading', { name: 'Check-ins' })).toBeVisible();
    await expect(page.locator('[data-day]')).toHaveCount(84);

    // Details are read-only until Edit.
    await expect(page.getByLabel('Mobile number (10 digits)')).toHaveCount(0);
    await page.getByRole('button', { name: 'Edit' }).click();
    await page.getByLabel('Mobile number (10 digits)').fill(newLocal);
    await page.getByRole('button', { name: 'Save number' }).click();
    await expect(page.getByText(`+91 ${newLocal.slice(0, 5)} ${newLocal.slice(5)}`)).toBeVisible();

    // Password is collapsed until the button opens it.
    const toggle = page.getByRole('button', { name: 'Change password' });
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await expect(page.getByLabel('New password', { exact: true })).toHaveCount(0);
    await toggle.click();
    await page.getByLabel('Current password', { exact: true }).fill('wrong-password-here');
    await page.getByLabel('New password', { exact: true }).fill(next);
    await page.getByLabel('Confirm new password', { exact: true }).fill(next);
    await page.getByRole('button', { name: 'Change password' }).click();
    await expect(page.getByText('Current password is incorrect')).toBeVisible();

    await page.getByLabel('Current password', { exact: true }).fill('e2e-first-passphrase');
    await page.getByRole('button', { name: 'Change password' }).click();
    await expect(page.getByText(/Password changed/)).toBeVisible();
    await expect(page.getByLabel('New password', { exact: true })).toHaveCount(0); // hidden again
    await expect(page).toHaveURL(/\/member\/profile$/); // still signed in
  } finally {
    await owner.send('POST', `/users/${m.id}/suspend`);
    await owner.dispose();
  }
});

test.describe('on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

  test('a member uploads a profile photo and sees it in the header and the drawer', async ({
    page,
    baseURL,
  }) => {
    const owner = await apiLogin(baseURL!, 'owner@boss.local');
    const m = await createMember(owner);
    try {
      await firstSignIn(page, m, 'e2e-first-passphrase');
      await page.goto('/member/profile');
      await expect(page.getByRole('heading', { name: 'Check-ins' })).toBeVisible();

      // Password stays collapsed until asked for.
      const toggle = page.getByRole('button', { name: 'Change password' });
      await expect(toggle).toHaveAttribute('aria-expanded', 'false');
      await toggle.click();
      await expect(page.getByRole('button', { name: 'Hide' })).toHaveAttribute(
        'aria-expanded',
        'true',
      );
      await expect(page.getByLabel('New password', { exact: true })).toBeVisible();
      await page.getByRole('button', { name: 'Cancel' }).click();
      await expect(page.getByLabel('New password', { exact: true })).toHaveCount(0);

      // No separate "Change photo" button: the avatar opens a menu. With no photo it offers only Choose.
      await expect(page.getByRole('button', { name: 'Change photo' })).toHaveCount(0);
      const avatar = page.getByRole('button', { name: 'Profile photo options' });
      expect((await avatar.boundingBox())!.width).toBeGreaterThanOrEqual(44);
      await avatar.click();
      const menu = page.getByRole('dialog', { name: 'Profile photo options' });
      await expect(menu.getByRole('button')).toHaveText(['Choose photo']);
      const [chooser] = await Promise.all([
        page.waitForEvent('filechooser'),
        menu.getByRole('button', { name: 'Choose photo' }).click(),
      ]);
      await chooser.setFiles({ name: 'me.png', mimeType: 'image/png', buffer: png(240) });
      const sheet = page.getByRole('dialog', { name: 'Profile photo', exact: true });
      await expect(sheet).toBeHidden();
      await expect(menu).toBeHidden();

      const header = page.getByRole('button', { name: 'Profile photo options' });
      await expect(header.locator('img')).toHaveAttribute('src', /\/media\/u\/avatar\//);
      await expect
        .poll(() => header.locator('img').evaluate((i: HTMLImageElement) => i.naturalWidth))
        .toBeGreaterThan(0);

      await page.getByRole('button', { name: 'Menu' }).click();
      const drawer = page.getByRole('dialog', { name: 'Menu' });
      const drawerImg = drawer.getByRole('link', { name: 'Zed, open profile' }).locator('img');
      await expect(drawerImg).toHaveAttribute('src', /\/media\/u\/avatar\//);
      await expect
        .poll(() => drawerImg.evaluate((i: HTMLImageElement) => i.naturalWidth))
        .toBeGreaterThan(0);
      await page.keyboard.press('Escape');

      // It survives a reload (the API returns avatarUrl on /me); View shows it large; Remove confirms.
      await page.reload();
      await expect(avatar.locator('img')).toBeVisible();
      await avatar.click();
      await expect(menu.getByRole('button')).toHaveText([
        'View photo',
        'Change photo',
        'Remove photo',
      ]);
      await menu.getByRole('button', { name: 'View photo' }).click();
      const viewer = page.getByRole('dialog', { name: 'Profile photo', exact: true });
      await expect(viewer.getByRole('img', { name: 'Profile photo of Zed' })).toBeVisible();
      await viewer.getByRole('button', { name: 'Close' }).click();
      await expect(viewer).toBeHidden();
      await expect(avatar).toBeFocused();

      await avatar.click();
      await menu.getByRole('button', { name: 'Remove photo' }).click();
      const confirm = page.getByRole('dialog', { name: 'Remove your profile photo?' });
      await confirm.getByRole('button', { name: 'Remove photo' }).click();
      await expect(confirm).toBeHidden();
      await expect(avatar).toHaveText('Z');
      await expect(avatar).toBeFocused();

      // The profile page has no app-bar avatar; Home does, and it links back here.
      await expect(page.getByRole('link', { name: 'Your profile' })).toHaveCount(0);
      await page.goto('/member/home');
      const barAvatar = page.getByRole('link', { name: 'Your profile' });
      const box = (await barAvatar.boundingBox())!;
      expect(box.width).toBeGreaterThanOrEqual(44);
      expect(box.height).toBeGreaterThanOrEqual(44);
      await barAvatar.click();
      await expect(page).toHaveURL(/\/member\/profile$/);
    } finally {
      await owner.send('POST', `/users/${m.id}/suspend`);
      await owner.dispose();
    }
  });
});
