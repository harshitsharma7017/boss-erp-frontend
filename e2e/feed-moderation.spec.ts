import { expect, test } from '@playwright/test';
import { apiLogin, createPostViaApi, loginPage, resetBuddyPair, uniqueCaption } from './api';

// Needs the seeded API (see playwright.config.ts). Each test creates its own post through the API.
// F-09 pauses Meera and always resumes her afterwards, so the seed is left as it was.
test.describe.configure({ mode: 'serial' });

// Reporting offers "Also block" (on by default); the spec unticks it, and this clears any block anyway.
test.afterAll(async ({ baseURL }) => resetBuddyPair(baseURL!));

test('F-08: a reported post is hidden by the admin, vanishes for others and the author is told', async ({
  browser,
  baseURL,
}) => {
  const caption = uniqueCaption('report e2e');
  const authorApi = await apiLogin(baseURL!, 'diya@boss.local');
  const postId = await createPostViaApi(authorApi, caption);

  // Ishaan reports it from the post menu; it disappears for him at once.
  const reporterCtx = await browser.newContext();
  const reporter = await reporterCtx.newPage();
  await loginPage(reporter, 'ishaan@boss.local');
  await reporter.goto(`/member/feed/posts/${postId}`);
  await expect(reporter.getByText(caption)).toBeVisible();
  await reporter.getByRole('button', { name: 'More options' }).click();
  await reporter.getByRole('button', { name: 'Report post' }).click();
  const report = reporter.getByRole('dialog', { name: 'Report post' });
  await report.getByRole('radio', { name: 'Spam' }).check();
  await report.getByRole('checkbox', { name: 'Also block Diya' }).uncheck();
  await report.getByRole('button', { name: 'Send report' }).click();
  await expect(report.getByText("Thanks. We'll review it. You won't see it again.")).toBeVisible();
  await report.getByRole('button', { name: 'Close', exact: true }).click();
  await expect(reporter.getByText(caption)).toBeHidden();
  expect((await reporter.request.get(`/api/posts/${postId}`)).status()).toBe(404);

  // The admin finds it under Moderation > Content and hides it.
  const adminCtx = await browser.newContext();
  const admin = await adminCtx.newPage();
  await loginPage(admin, 'admin@boss.local');
  await admin.goto('/admin/moderation');
  await admin.getByRole('tab', { name: 'Content' }).click();
  const row = admin.getByRole('listitem').filter({ hasText: caption });
  await expect(row).toBeVisible();
  await expect(row).not.toContainText(/\+91|@boss/);
  await row.getByRole('button', { name: 'Take action' }).click();
  const sheet = admin.getByRole('dialog', { name: /Take action on/ });
  await sheet.getByRole('radio', { name: /^Hide/ }).check();
  await sheet.getByRole('button', { name: 'Confirm' }).click();
  await expect(admin.getByText(/Report updated\./)).toBeVisible();

  // Aarav (who did not report) no longer sees it, in the feed or by link.
  const thirdCtx = await browser.newContext();
  const third = await thirdCtx.newPage();
  await loginPage(third, 'aarav@boss.local');
  expect((await third.request.get(`/api/posts/${postId}`)).status()).toBe(404);
  const feed = (await (await third.request.get('/api/feed?limit=20')).json()) as {
    posts: { id: string }[];
  };
  expect(feed.posts.some((p) => p.id === postId)).toBe(false);
  await third.goto(`/member/feed/posts/${postId}`);
  await expect(third.getByText('This post is no longer available.').first()).toBeVisible();

  // Diya is told her post was removed, without who reported or hid it.
  const notices = await authorApi.get<{ items: { type: string; payload: object }[] }>(
    '/notifications?limit=5',
  );
  const notice = notices.items.find((n) => n.type === 'content_moderated');
  expect(notice).toBeTruthy();
  expect(JSON.stringify(notice)).not.toMatch(/Ishaan|reporter|admin/i);
  await authorApi.dispose();
  const authorCtx = await browser.newContext();
  const authorPage = await authorCtx.newPage();
  await loginPage(authorPage, 'diya@boss.local');
  await authorPage.goto('/member/notifications');
  await expect(
    authorPage.getByText('Your post was removed for breaking the community guidelines.').first(),
  ).toBeVisible();

  await Promise.all([reporterCtx, adminCtx, thirdCtx, authorCtx].map((c) => c.close()));
});

test('F-09: the admin deletes a post and pauses the member, who sees the paused notice', async ({
  browser,
  baseURL,
}) => {
  const caption = uniqueCaption('delete e2e');
  const meeraApi = await apiLogin(baseURL!, 'meera@boss.local');
  const postId = await createPostViaApi(meeraApi, caption);
  const adminApi = await apiLogin(baseURL!, 'admin@boss.local');
  const meera = await adminApi.get<{ post: { author: { id: string } } }>(`/admin/posts/${postId}`);
  const meeraId = meera.post.author.id;

  const adminCtx = await browser.newContext();
  const meeraCtx = await browser.newContext();
  try {
    const admin = await adminCtx.newPage();
    await loginPage(admin, 'admin@boss.local');
    await admin.goto('/admin/community');
    const row = admin.getByRole('listitem').filter({ hasText: caption });
    await expect(row).toBeVisible();
    await row.getByRole('button', { name: 'Delete, Meera' }).click();
    await admin
      .getByRole('dialog', { name: 'Delete permanently?' })
      .getByRole('button', { name: 'Delete' })
      .click();
    await expect(row.getByText('Deleted')).toBeVisible();

    await row.getByRole('link', { name: 'Open, Meera' }).click();
    await expect(admin.getByText('This post was deleted.')).toBeVisible();
    await admin.getByRole('button', { name: 'Pause Community access' }).click();
    await admin
      .getByRole('dialog', { name: /Pause Meera/ })
      .getByRole('button', { name: 'Pause', exact: true })
      .click();
    await expect(admin.getByText('Community access paused.')).toBeVisible();

    // The post is gone for everyone else, and Meera sees the paused notice.
    const otherApi = await apiLogin(baseURL!, 'ishaan@boss.local');
    await expect(async () => {
      const res = await otherApi.ctx.get(`/api/posts/${postId}`);
      expect(res.status()).toBe(404);
    }).toPass();
    await otherApi.dispose();

    const page = await meeraCtx.newPage();
    await loginPage(page, 'meera@boss.local');
    await page.goto('/member/feed');
    await expect(page.getByText(/Your Community access is paused/)).toBeVisible();
    expect((await page.request.get('/api/feed?limit=20')).status()).toBe(403);
  } finally {
    await adminApi.send('POST', `/admin/feed/${meeraId}/unrestrict`).catch(() => undefined);
    await adminApi.dispose();
    await meeraApi.dispose();
    await adminCtx.close();
    await meeraCtx.close();
  }
});
