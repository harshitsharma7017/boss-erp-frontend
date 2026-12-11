import { expect, test } from '@playwright/test';
import { apiLogin, createPostViaApi, loginPage, uniqueCaption } from './api';

// Needs the seeded API (see playwright.config.ts). Each test creates its own post through the API,
// so the file can run again on the same seed. Rohan has blocked Ishaan in the seed.
test.describe.configure({ mode: 'serial' });

test('F-06: a comment and a reply show, and both authors are notified with a deep link', async ({
  browser,
  baseURL,
}) => {
  const aaravApi = await apiLogin(baseURL!, 'aarav@boss.local');
  const postId = await createPostViaApi(aaravApi, uniqueCaption('comments e2e'));
  await aaravApi.dispose();

  // Kabir comments on Aarav's post.
  const kabirCtx = await browser.newContext();
  const kabir = await kabirCtx.newPage();
  await loginPage(kabir, 'kabir@boss.local');
  await kabir.goto(`/member/feed/posts/${postId}`);
  await kabir.getByRole('button', { name: /^Comments, 0/ }).click();
  const kabirSheet = kabir.getByRole('dialog', { name: /Comments/ });
  await expect(kabirSheet.getByText('No comments yet. Start the conversation.')).toBeVisible();
  await kabirSheet.getByLabel('Write a comment').fill('Great session, well done');
  await kabirSheet.getByRole('button', { name: 'Send' }).click();
  await expect(kabirSheet.getByRole('article', { name: 'Comment by You' })).toBeVisible();
  await expect(kabirSheet.getByText('Great session, well done')).toBeVisible();
  await expect(kabirSheet.getByText('Comment posted')).toBeAttached();

  // Aarav sees the notification, follows the deep link and replies.
  const aaravCtx = await browser.newContext();
  const aarav = await aaravCtx.newPage();
  await loginPage(aarav, 'aarav@boss.local');
  await aarav.goto('/member/notifications');
  await aarav
    .getByRole('button', { name: /Kabir commented on your post\./ })
    .first()
    .click();
  await expect(aarav).toHaveURL(new RegExp(`/member/feed/posts/${postId}\\?comments=1&focus=`));
  const aaravSheet = aarav.getByRole('dialog', { name: /Comments/ });
  await expect(aaravSheet.getByText('Great session, well done')).toBeVisible();
  await aaravSheet.getByRole('button', { name: 'Reply to Kabir' }).click();
  await aaravSheet.getByLabel('Write a comment').fill('Thanks, see you Monday');
  await aaravSheet.getByRole('button', { name: 'Send' }).click();
  await expect(aaravSheet.getByText('Thanks, see you Monday')).toBeVisible();
  await expect(aaravSheet.getByText('Comment posted')).toBeAttached();
  await expect(aaravSheet.getByRole('heading', { name: /Comments · 2/ })).toBeVisible();

  // Kabir is told about the reply, and the thread shows both comments for him too.
  await kabir.goto('/member/notifications');
  await kabir
    .getByRole('button', { name: /Aarav replied to your comment\./ })
    .first()
    .click();
  await expect(kabir).toHaveURL(new RegExp(`/member/feed/posts/${postId}\\?comments=1`));
  const again = kabir.getByRole('dialog', { name: /Comments/ });
  await expect(again.getByText('Great session, well done')).toBeVisible();
  await again.getByRole('button', { name: /View 1 reply/ }).click();
  await expect(again.getByText('Thanks, see you Monday')).toBeVisible();

  await kabirCtx.close();
  await aaravCtx.close();
});

test('a blocked pair never sees each other’s post or comments and gets no notification', async ({
  browser,
  baseURL,
}) => {
  const rohanApi = await apiLogin(baseURL!, 'rohan@boss.local');
  const postId = await createPostViaApi(rohanApi, uniqueCaption('blocked pair e2e'));
  const before = await rohanApi.get<{ items: { id: string }[] }>('/notifications?limit=50');

  // Kabir comments on Rohan's post: Rohan is notified (control).
  const kabirApi = await apiLogin(baseURL!, 'kabir@boss.local');
  await kabirApi.send('POST', `/posts/${postId}/comments`, {
    clientId: crypto.randomUUID(),
    body: 'Nice one',
  });
  await kabirApi.dispose();

  // Ishaan cannot open the post or its comments.
  const ishaanCtx = await browser.newContext();
  const ishaan = await ishaanCtx.newPage();
  await loginPage(ishaan, 'ishaan@boss.local');
  const res = await ishaan.request.get(`/api/posts/${postId}`);
  expect(res.status()).toBe(404);
  expect((await ishaan.request.get(`/api/posts/${postId}/comments`)).status()).toBe(404);
  const feed = (await (await ishaan.request.get('/api/feed?limit=20')).json()) as {
    posts: { id: string }[];
  };
  expect(feed.posts.some((p) => p.id === postId)).toBe(false);
  await ishaan.goto(`/member/feed/posts/${postId}?comments=1`);
  await expect(ishaan.getByText('This post is no longer available.').first()).toBeVisible();

  // Ishaan writing to it is refused, and Rohan hears nothing from Ishaan.
  const csrf = (await ishaanCtx.cookies()).find((c) => c.name === 'csrf')?.value ?? '';
  const write = await ishaan.request.post(`/api/posts/${postId}/comments`, {
    headers: { 'X-CSRF-Token': csrf },
    data: { clientId: crypto.randomUUID(), body: 'Hello there' },
  });
  expect(write.status()).toBe(404);
  await ishaanCtx.close();

  const after = await rohanApi.get<{
    items: { id: string; type: string; payload: { firstName?: string } }[];
  }>('/notifications?limit=50');
  const fresh = after.items.filter((n) => !before.items.some((b) => b.id === n.id));
  expect(fresh.map((n) => n.payload.firstName)).toEqual(['Kabir']);
  await rohanApi.dispose();
});
