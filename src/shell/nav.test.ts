import { existsSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import type { Role } from '@contract';
import { navFor } from './nav';

const TABS: Record<Role, string[]> = {
  member: [
    '/member/home',
    '/member/feed',
    '/member/check-in',
    '/member/buddy',
    '/member/notifications',
  ],
  owner: [
    '/admin/overview',
    '/admin/roster',
    '/admin/users',
    '/admin/attendance',
    '/admin/requests',
  ],
  admin: [
    '/admin/overview',
    '/admin/roster',
    '/admin/users',
    '/admin/attendance',
    '/admin/moderation',
  ],
  trainer: [
    '/trainer/overview',
    '/trainer/roster',
    '/trainer/requests',
    '/trainer/scan',
    '/trainer/notifications',
  ],
};

describe('navFor', () => {
  it.each(Object.keys(TABS) as Role[])(
    '%s has exactly five tabs, all in the sidebar too (except the raised Check in)',
    (role) => {
      const { tabs, sections } = navFor(role);
      expect(tabs.map((i) => i.to)).toEqual(TABS[role]);
      const all = sections.flatMap((s) => s.items.map((i) => i.to));
      for (const tab of tabs.filter((i) => !i.raised)) expect(all).toContain(tab.to);
    },
  );

  it('keeps Check in out of the member drawer and sidebar, but in the bottom bar', () => {
    const { tabs, sections } = navFor('member');
    expect(sections.flatMap((s) => s.items.map((i) => i.to))).not.toContain('/member/check-in');
    expect(tabs.map((i) => i.to)).toContain('/member/check-in');
  });

  it.each(Object.keys(TABS) as Role[])('%s tabs each name a PNG icon', (role) => {
    for (const tab of navFor(role).tabs.filter((i) => !i.raised)) {
      expect(tab.tabIcon).toMatch(/^[a-z-]+$/);
      // The PNG is built from an SVG source by `npm run icons:nav`; both are committed.
      expect(existsSync(path.resolve(`public/icons/nav/${tab.tabIcon}.png`))).toBe(true);
      expect(existsSync(path.resolve(`scripts/nav-icons/${tab.tabIcon}.svg`))).toBe(true);
    }
  });

  it('gives only the member the raised centre tab, and it is Check in', () => {
    for (const role of Object.keys(TABS) as Role[]) {
      const raised = navFor(role).tabs.flatMap((t, i) => (t.raised ? [[i, t.to]] : []));
      expect(raised).toEqual(role === 'member' ? [[2, '/member/check-in']] : []);
    }
  });

  it('puts the pending badge on owner Requests and the reports badge on admin Moderation', () => {
    expect(navFor('owner').tabs.at(-1)?.badge).toBe('pending');
    expect(navFor('admin').tabs.at(-1)?.badge).toBe('reports');
  });

  it('lists Inquiries after Staff Directory for owner and admin only, as a sidebar item with the due badge', () => {
    const operations = (role: Role) =>
      navFor(role)
        .sections.flatMap((x) => x.items)
        .map((i) => i.to);
    for (const role of ['owner', 'admin'] as const) {
      const all = operations(role);
      expect(all.indexOf('/admin/inquiries')).toBe(all.indexOf('/admin/users') + 1);
      const item = navFor(role)
        .sections.flatMap((x) => x.items)
        .find((i) => i.to === '/admin/inquiries');
      expect(item).toMatchObject({ labelKey: 'nav.inquiries', badge: 'followUps' });
      // Not a tab: the bottom bar stays at five and needs no new icon.
      expect(item?.tabIcon).toBeUndefined();
      expect(navFor(role).tabs.map((i) => i.to)).not.toContain('/admin/inquiries');
    }
    for (const role of ['trainer', 'member'] as const) {
      expect(operations(role).some((to) => to.includes('inquiries'))).toBe(false);
    }
  });

  // The "Coming soon" preview section has its own tests (src/preview/wiring.test.tsx).
  const sections = (role: Role) =>
    navFor(role)
      .sections.filter((x) => x.labelKey !== 'preview.nav.section')
      .map((x) => [x.labelKey, x.items.map((i) => i.to)] as const);

  it('gives owner and admin a Business section after Operations, with no tabs and no dead links', () => {
    for (const role of ['owner', 'admin'] as const) {
      const all = sections(role);
      expect(all.map(([k]) => k)).toEqual([
        'nav.sectionOperations',
        'nav.sectionBusiness',
        'nav.sectionCommunity',
      ]);
      expect(all[1]?.[1]).toEqual([
        '/admin/members',
        '/admin/renewals',
        '/admin/payments',
        '/admin/catalog',
        '/admin/trainers',
        ...(role === 'owner' ? ['/admin/expenses', '/admin/reports'] : []),
        '/admin/team',
      ]);
      const tabs = navFor(role).tabs.map((t) => t.to);
      for (const to of all[1]?.[1] ?? []) expect(tabs).not.toContain(to);
    }
  });

  it('lists Expenses and Reports for the owner only, in the drawer and sidebar and never in the bottom bar', () => {
    const owner = sections('owner').flatMap(([, to]) => to);
    expect(owner).toEqual(expect.arrayContaining(['/admin/expenses', '/admin/reports']));
    for (const role of ['admin', 'trainer', 'member'] as const) {
      const all = sections(role).flatMap(([, to]) => to);
      expect(all).not.toContain('/admin/expenses');
      expect(all).not.toContain('/admin/reports');
    }
    for (const role of ['owner', 'admin', 'trainer', 'member'] as const) {
      const tabs = navFor(role).tabs.map((x) => x.to);
      expect(tabs).not.toContain('/admin/expenses');
      expect(tabs).not.toContain('/admin/reports');
    }
  });

  it('puts the renewals badge on Renewals, for owner and admin, and not in the bottom bar', () => {
    for (const role of ['owner', 'admin'] as const) {
      const item = navFor(role)
        .sections.flatMap((x) => x.items)
        .find((i) => i.to === '/admin/renewals');
      expect(item).toMatchObject({ labelKey: 'nav.renewals', badge: 'renewals' });
      expect(item?.tabIcon).toBeUndefined();
      expect(navFor(role).tabs.map((i) => i.to)).not.toContain('/admin/renewals');
    }
    for (const role of ['trainer', 'member'] as const) {
      expect(sections(role).flatMap(([, to]) => to)).not.toContain('/admin/renewals');
    }
  });

  it('gives the trainer My clients and the member Membership as drawer items only', () => {
    const t = sections('trainer').flatMap(([, to]) => to);
    expect(t).toContain('/trainer/clients');
    const m = sections('member').flatMap(([, to]) => to);
    expect(m).toContain('/member/membership');
    expect(m.indexOf('/member/membership')).toBeGreaterThan(m.indexOf('/member/home'));
    for (const role of ['trainer', 'member'] as const) {
      expect(sections(role).map(([k]) => k)).not.toContain('nav.sectionBusiness');
      expect(navFor(role).tabs.map((x) => x.to)).not.toEqual(
        expect.arrayContaining(['/trainer/clients', '/member/membership']),
      );
    }
  });
});
