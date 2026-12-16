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
});
