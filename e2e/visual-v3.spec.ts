import { appendFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { apiLogin, loginPage } from './api';

/**
 * Stitch v3 visual capture (docs/design/stitch-v3-plan.md, section 7). Not a gate: it only saves
 * screenshots to compare by eye with the design's code.html renders, and checks the 44px touch rule
 * on phones. Excluded from the default run (playwright.config.ts greps out @visual).
 *
 *   VISUAL_OUT=/some/folder VISUAL_RUN=1 npx playwright test e2e/visual-v3.spec.ts
 *
 * It writes to the e2e database only (an invite, a match, a booking, a pending request, story views),
 * so run it on the separate e2e stack and reseed before the normal suite.
 */
const OUT = process.env.VISUAL_OUT ?? path.join('test-results', 'visual-v3');

const VIEWPORTS = {
  desktop: { viewport: { width: 1280, height: 800 }, isMobile: false, hasTouch: false },
  mobile: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true },
} as const;

type Shot = {
  name: string;
  path: string;
  quick?: boolean;
  action?: (page: Page) => Promise<void>;
};

const ADMIN: Shot[] = [
  { name: 'overview', path: '/admin/overview' },
  { name: 'roster', path: '/admin/roster' },
  { name: 'shift-settings', path: '/admin/shift-settings' },
  { name: 'attendance', path: '/admin/attendance' },
  { name: 'attendance-members', path: '/admin/attendance?tab=members' },
  { name: 'events', path: '/admin/events' },
  { name: 'check-in-display', path: '/admin/check-in-display' },
  { name: 'requests', path: '/admin/requests' },
  { name: 'users', path: '/admin/users' },
  { name: 'inquiries', path: '/admin/inquiries' },
  { name: 'inquiry-detail', path: 'INQUIRY' },
  { name: 'members', path: '/admin/members' },
  { name: 'renewals', path: '/admin/renewals' },
  { name: 'renewals-overdue', path: '/admin/renewals?view=overdue' },
  { name: 'payments', path: '/admin/payments' },
  { name: 'catalog', path: '/admin/catalog' },
  { name: 'trainer-load', path: '/admin/trainers' },
  { name: 'expenses', path: '/admin/expenses' },
  { name: 'reports', path: '/admin/reports' },
  { name: 'reports-sales', path: '/admin/reports?tab=sales' },
  { name: 'reports-leads', path: '/admin/reports?tab=leads' },
  { name: 'community', path: '/admin/community' },
  { name: 'moderation', path: '/admin/moderation' },
  { name: 'profile', path: '/admin/profile' },
  // Sample-data preview pages (docs/preview-pages-plan.md).
  { name: 'preview-team', path: '/admin/team' },
  { name: 'preview-team-targets', path: '/admin/team?tab=targets' },
  { name: 'preview-team-kpi', path: '/admin/team?tab=kpi' },
  { name: 'preview-absences', path: '/admin/absences' },
  { name: 'preview-ai-calls', path: '/admin/ai-calls' },
  { name: 'preview-ai-calls-settings', path: '/admin/ai-calls?tab=settings' },
  { name: 'preview-messaging', path: '/admin/messaging' },
  { name: 'preview-staff-code', path: '/admin/staff-code-preview' },
  { name: 'preview-site', path: '/site' },
  {
    name: 'dialog-gym-qr',
    path: '/admin/overview',
    action: (p) =>
      p
        .getByRole('button', { name: /gym QR/i })
        .first()
        .click(),
  },
];

const TRAINER: Shot[] = [
  { name: 'overview', path: '/trainer/overview' },
  { name: 'roster', path: '/trainer/roster' },
  { name: 'requests', path: '/trainer/requests' },
  { name: 'requests-new', path: '/trainer/requests/new' },
  { name: 'scan', path: '/trainer/scan' },
  { name: 'clients', path: '/trainer/clients' },
  { name: 'notifications', path: '/trainer/notifications' },
  { name: 'profile', path: '/trainer/profile' },
  { name: 'preview-work', path: '/trainer/work' },
];

const MEMBER: Shot[] = [
  { name: 'home', path: '/member/home' },
  { name: 'membership', path: '/member/membership' },
  { name: 'diet', path: '/member/diet' },
  { name: 'check-in', path: '/member/check-in' },
  { name: 'events', path: '/member/events' },
  {
    name: 'event-detail',
    path: '/member/events',
    action: (page) =>
      page
        .getByRole('link', { name: /HYROX Bootcamp/ })
        .first()
        .click(),
  },
  { name: 'feed', path: '/member/feed' },
  { name: 'feed-new', path: '/member/feed/new' },
  { name: 'post-detail', path: 'POST' },
  {
    name: 'story-open',
    path: '/member/feed',
    // Captured as soon as the viewer opens: stories auto-advance and close after the last one.
    quick: true,
    action: async (p) => {
      const row = p.getByRole('region', { name: 'Stories' });
      await row
        .getByRole('button', { name: /^Story from/ })
        .last()
        .click();
      await p.getByRole('dialog', { name: /story/i }).waitFor({ timeout: 10_000 });
      await p.waitForTimeout(400);
    },
  },
  {
    name: 'comments-sheet',
    path: 'POST',
    action: (p) =>
      p
        .getByRole('button', { name: /^Comments, / })
        .first()
        .click(),
  },
  { name: 'buddy', path: '/member/buddy' },
  { name: 'buddy-match', path: 'MATCH' },
  { name: 'book', path: '/member/book' },
  { name: 'saved', path: '/member/saved' },
  { name: 'notifications', path: '/member/notifications' },
  { name: 'profile', path: '/member/profile' },
  { name: 'preview-progress', path: '/member/progress' },
  { name: 'preview-levels', path: '/member/levels' },
  { name: 'preview-water', path: '/member/water' },
  { name: 'preview-plan', path: '/member/plan' },
  { name: 'preview-pass', path: '/member/pass' },
  { name: 'preview-challenges', path: '/member/challenges' },
];

const ROLES = {
  owner: { email: 'owner@boss.local', shots: ADMIN },
  trainer: { email: 'vikram@boss.local', shots: TRAINER },
  member: { email: 'aarav@boss.local', shots: MEMBER },
} as const;

let postId = '';
let matchId = '';
let inquiryId = '';

/** Idempotent data for screens that are empty on a fresh seed: a match, a booking, a pending request. */
test.beforeAll(async ({ baseURL }) => {
  const aarav = await apiLogin(baseURL!, 'aarav@boss.local');
  const kabir = await apiLogin(baseURL!, 'kabir@boss.local');
  try {
    const feed = await aarav.get<{ posts: { id: string }[] }>('/feed');
    postId = feed.posts[0]!.id;
    let { matches } = await aarav.get<{ matches: { id: string }[] }>('/buddy/matches');
    if (!matches.length) {
      const top = await aarav.get<{ candidate: { member: { id: string } } | null }>(
        '/buddy/top-match',
      );
      const res = await aarav.send<{ invite?: { id: string } }>('POST', '/buddy/invites', {
        memberId: top.candidate!.member.id,
      });
      if (res.invite) await kabir.send('POST', `/buddy/invites/${res.invite.id}/accept`);
      ({ matches } = await aarav.get<{ matches: { id: string }[] }>('/buddy/matches'));
      await aarav.send('POST', `/buddy/matches/${matches[0]!.id}/book`, {});
    }
    matchId = matches[0]!.id;
  } finally {
    await Promise.all([aarav.dispose(), kabir.dispose()]);
  }
  const owner = await apiLogin(baseURL!, 'owner@boss.local');
  try {
    const { inquiries } = await owner.get<{ inquiries: { id: string }[] }>(
      '/admin/inquiries?view=open',
    );
    inquiryId = inquiries[0]?.id ?? '';
  } finally {
    await owner.dispose();
  }
});

async function ensurePendingRequest(page: Page) {
  await page.goto('/trainer/requests');
  if (
    await page
      .getByText('Pending')
      .first()
      .isVisible()
      .catch(() => false)
  )
    return;
  await page.goto('/trainer/requests/new');
  await page.getByLabel('Swap with').selectOption({ index: 1 });
  await page.getByLabel(/Reason/).fill('Visual capture');
  await page.getByRole('button', { name: 'Send request' }).click();
  await page.waitForURL(/\/trainer\/requests$/);
}

async function settle(page: Page) {
  await page.waitForLoadState('networkidle', { timeout: 8000 }).catch(() => {});
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(300);
}

/** Every visible control on a phone is at least 44px in its smaller hit dimension. */
async function smallTargets(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const out: string[] = [];
    for (const el of document.querySelectorAll<HTMLElement>(
      'button, a[href], [role="tab"], input:not([type="hidden"]), select, textarea',
    )) {
      let r = el.getBoundingClientRect();
      // Off-screen until focused (skip link) or visually hidden (file input behind a label).
      if (r.width <= 1 || r.height <= 1 || r.bottom <= 0 || r.right <= 0) continue;
      if (el.closest('[aria-hidden="true"], .sr-only')) continue;
      // A radio or checkbox is hit through its label.
      const label = el.closest('label');
      if (label && el.tagName === 'INPUT') r = label.getBoundingClientRect();
      if (getComputedStyle(el).visibility === 'hidden') continue;
      // Inline text links inside a sentence are exempt (WCAG 2.5.8 inline exception).
      if (el.tagName === 'A' && getComputedStyle(el).display === 'inline') continue;
      if (Math.min(r.width, r.height) < 43.5) {
        const name = (el.getAttribute('aria-label') ?? el.textContent ?? '').trim().slice(0, 40);
        out.push(
          `${el.tagName.toLowerCase()} "${name}" ${Math.round(r.width)}x${Math.round(r.height)}`,
        );
      }
    }
    return out;
  });
}

for (const [vpName, vp] of Object.entries(VIEWPORTS)) {
  for (const theme of ['dark', 'light'] as const) {
    test.describe(`@visual ${vpName} ${theme}`, () => {
      test.use({ ...vp, reducedMotion: 'reduce' });

      test.beforeEach(async ({ page }) => {
        await page.addInitScript((t) => localStorage.setItem('boss-theme', t), theme);
      });

      const dir = path.join(OUT, `${vpName}-${theme}`);
      mkdirSync(dir, { recursive: true });

      test(`login ${vpName} ${theme}`, async ({ page }) => {
        await page.goto('/login');
        await settle(page);
        await page.screenshot({ path: path.join(dir, 'login.png'), fullPage: true });
      });

      for (const [role, cfg] of Object.entries(ROLES)) {
        test(`${role} ${vpName} ${theme}`, async ({ page }) => {
          test.setTimeout(240_000);
          await loginPage(page, cfg.email);
          if (role === 'trainer') await ensurePendingRequest(page);
          const touch: string[] = [];
          // VISUAL_SHOTS=name1,name2 captures a subset (debugging one screen).
          const only = process.env.VISUAL_SHOTS?.split(',');
          for (const shot of cfg.shots.filter((s) => !only || only.includes(s.name))) {
            const target =
              shot.path === 'POST'
                ? `/member/feed/posts/${postId}`
                : shot.path === 'MATCH'
                  ? `/member/buddy/matches/${matchId}`
                  : shot.path === 'INQUIRY'
                    ? `/admin/inquiries/${inquiryId}`
                    : shot.path;
            await page.goto(target);
            await settle(page);
            if (shot.action) {
              await shot.action(page);
              if (!shot.quick) await settle(page);
            }
            await page.screenshot({
              path: path.join(dir, `${role}-${shot.name}.png`),
              fullPage: !shot.action,
            });
            if (vpName === 'mobile' && !shot.action) {
              for (const s of await smallTargets(page)) touch.push(`${shot.name}: ${s}`);
            }
          }
          if (vpName === 'mobile') {
            const home = cfg.shots[0]!.path;
            await page.goto(home);
            await settle(page);
            await page.getByRole('button', { name: 'Menu' }).click();
            await expect(page.getByRole('dialog', { name: 'Menu' })).toBeVisible();
            await settle(page);
            await page.screenshot({ path: path.join(dir, `${role}-menu-drawer.png`) });
          }
          if (vpName === 'mobile') {
            appendFileSync(
              path.join(OUT, 'touch-under-44.txt'),
              `## ${role} ${theme}\n${touch.length ? touch.join('\n') : 'none'}\n`,
            );
          }
        });
      }
    });
  }
}
