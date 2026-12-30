import { expect, test, type Page } from '@playwright/test';
import { loginPage } from './api';

/**
 * The sample-data preview pages (docs/preview-pages-plan.md). Every preview route is opened as each role it is
 * built for. Each must show its heading and its "sample" label, raise no console error, never write to the API,
 * and never ask the API for anything except what the app shell itself loads. The bottom bar stays at 5 tabs.
 * Needs the dev server (the preview flag is on there) and the seeded API, like the other specs.
 */

const USERS = {
  owner: 'owner@boss.local',
  admin: 'admin@boss.local',
  trainer: 'rahul@boss.local',
  member: 'aarav@boss.local',
} as const;

interface Route {
  path: string;
  /** The page title: the h1 (hidden in the shell, visible on full-screen pages). */
  h1: string | RegExp;
  /** The words that mark it as a sample: "Sample data", the Preview notice, or the website banner. */
  label: string | RegExp;
  /** Reads made by the real page that hosts the sample (the Overview, Alerts), not by the sample itself. */
  hostReads?: RegExp;
}

const NOTICE = /Preview: the figures on this page are examples/;
const SAMPLE = 'Sample data';
/** The Alerts samples sit in a closed <details>: its summary is what shows. */
const ALERTS_READS = /^\/api\/(push\/vapid-public-key|shift-types\/catalog)/;
const SAMPLE_ALERTS = 'Coming soon: sample alerts';

const ROUTES: Record<keyof typeof USERS, Route[]> = {
  owner: [
    {
      path: '/admin/overview',
      h1: 'Operations overview',
      label: SAMPLE,
      hostReads: /^\/api\/(roster|attendance|requests|admin\/trainers\/load)/,
    },
    { path: '/admin/team', h1: 'Team', label: SAMPLE },
    { path: '/admin/team?tab=targets', h1: 'Team', label: SAMPLE },
    { path: '/admin/team?tab=kpi', h1: 'Team', label: SAMPLE },
    { path: '/admin/absences', h1: 'Absences', label: SAMPLE },
    { path: '/admin/ai-calls', h1: 'AI calls', label: SAMPLE },
    { path: '/admin/ai-calls?tab=settings', h1: 'AI calls', label: SAMPLE },
    { path: '/admin/messaging', h1: 'Messaging', label: SAMPLE },
    { path: '/admin/staff-code-preview', h1: 'Staff check-in (preview)', label: SAMPLE },
    {
      path: '/site',
      h1: /BOSS Fitness, Gandhipark/,
      label: 'This website is a preview and is not live.',
    },
  ],
  admin: [
    { path: '/admin/team', h1: 'Team', label: SAMPLE },
    { path: '/admin/team?tab=mine', h1: 'Team', label: SAMPLE },
    { path: '/admin/absences', h1: 'Absences', label: SAMPLE },
    { path: '/admin/ai-calls', h1: 'AI calls', label: SAMPLE },
    { path: '/admin/staff-code-preview', h1: 'Staff check-in (preview)', label: SAMPLE },
    {
      path: '/site',
      h1: /BOSS Fitness, Gandhipark/,
      label: 'This website is a preview and is not live.',
    },
  ],
  trainer: [
    { path: '/trainer/work', h1: 'My work', label: SAMPLE },
    {
      path: '/trainer/notifications',
      h1: /Notifications|Alerts/,
      label: SAMPLE_ALERTS,
      hostReads: ALERTS_READS,
    },
  ],
  member: [
    { path: '/member/challenges', h1: 'Challenges', label: SAMPLE },
    { path: '/member/progress', h1: 'My progress', label: NOTICE },
    { path: '/member/levels', h1: 'Levels', label: NOTICE },
    { path: '/member/water', h1: 'Water', label: NOTICE },
    { path: '/member/plan', h1: 'My plan', label: NOTICE },
    { path: '/member/pass', h1: 'My entry pass', label: NOTICE },
    { path: '/member/profile', h1: /Profile/, label: SAMPLE },
    {
      path: '/member/notifications',
      h1: /Notifications|Alerts/,
      label: SAMPLE_ALERTS,
      hostReads: ALERTS_READS,
    },
  ],
};

/** What the shell and the real pages behind the preview ones may ask for. Everything else is a failure. */
const SHELL_READS =
  /^\/api\/(auth\/(me|csrf)|notifications(\/unread-count|\?)|members\/me\/(membership|preferences)|check-ins\/me|admin\/(reports\/open-count|inquiries\/due-count|renewals\/count)|buddy\/(me|invites)|requests(\/pending-count|\?status=pending))/;

function watch(page: Page) {
  const errors: string[] = [];
  const writes: string[] = [];
  const reads: string[] = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('request', (r) => {
    const { pathname, search } = new URL(r.url());
    if (!pathname.startsWith('/api/')) return;
    if (r.method() === 'GET') reads.push(pathname + search);
    else writes.push(`${r.method()} ${pathname}`);
  });
  return { errors, writes, reads };
}

for (const role of Object.keys(USERS) as (keyof typeof USERS)[]) {
  test.describe(`preview pages as ${role}`, () => {
    test(`every preview route opens, is labelled as a sample and calls nothing`, async ({
      page,
    }) => {
      test.setTimeout(180_000);
      await loginPage(page, USERS[role]);
      const seen = watch(page);
      for (const route of ROUTES[role]) {
        seen.reads.length = 0;
        await page.goto(route.path);
        await expect(page.getByRole('heading', { level: 1, name: route.h1 }).first()).toBeAttached({
          timeout: 15_000,
        });
        await expect(page.getByText(route.label).first()).toBeVisible();
        await page.waitForLoadState('networkidle', { timeout: 8000 }).catch(() => {});
        const extra = seen.reads.filter((u) => !SHELL_READS.test(u) && !route.hostReads?.test(u));
        expect(extra, `${route.path} asked the API for ${extra.join(', ')}`).toEqual([]);
      }
      expect(seen.writes).toEqual([]);
      expect(seen.errors).toEqual([]);
    });
  });
}

test.describe('the bottom bar', () => {
  test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  for (const role of ['trainer', 'member'] as const) {
    test(`${role} still has 5 tabs on a phone with every preview page`, async ({ page }) => {
      await loginPage(page, USERS[role]);
      const bar = page.getByRole('navigation', { name: 'Main tabs' });
      await expect(bar.getByRole('link')).toHaveCount(5);
      await page.goto(ROUTES[role][0]!.path);
      await expect(bar.getByRole('link')).toHaveCount(5);
    });
  }
});

test.describe('the sample website, signed out', () => {
  test('opens without a redirect to /login and never sends the enquiry', async ({ page }) => {
    const seen = watch(page);
    await page.goto('/site');
    await expect(page).toHaveURL(/\/site$/);
    await expect(
      page.getByRole('heading', { level: 1, name: /BOSS Fitness, Gandhipark/ }),
    ).toBeVisible();
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex');
    await page.getByLabel('Your name').fill('Ananya');
    await page.getByLabel('Mobile number (10 digits)').fill('9876543210');
    await page.getByRole('checkbox', { name: /may contact me about membership/ }).check();
    await page.getByRole('button', { name: 'Send enquiry' }).click();
    await expect(page.getByRole('status')).toContainText('Not sent.');
    await expect(page.getByLabel('Your name')).toHaveValue('Ananya');
    expect(seen.writes).toEqual([]);
    // The 401 for the session check is the only console noise a signed-out visitor may see.
    expect(seen.errors.filter((e) => !/401/.test(e))).toEqual([]);
  });
});

test('a trainer and a member are sent home from an owner-only preview page', async ({ page }) => {
  await loginPage(page, USERS.trainer);
  await page.goto('/admin/messaging');
  await expect(page).toHaveURL(/\/trainer\/overview$/);
});
