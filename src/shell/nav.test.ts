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
});
