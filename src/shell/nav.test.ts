import { describe, expect, it } from 'vitest';
import type { Role } from '@contract';
import { navFor } from './nav';

const TABS: Record<Role, string[]> = {
  member: [
    '/member/home',
    '/member/feed',
    '/member/buddy',
    '/member/check-in',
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
    '%s has exactly five tabs, all in the sidebar too',
    (role) => {
      const { tabs, sections } = navFor(role);
      expect(tabs.map((i) => i.to)).toEqual(TABS[role]);
      const all = sections.flatMap((s) => s.items.map((i) => i.to));
      for (const tab of tabs) expect(all).toContain(tab.to);
    },
  );

  it.each(Object.keys(TABS) as Role[])('%s tabs each name a PNG icon', (role) => {
    for (const tab of navFor(role).tabs) expect(tab.tabIcon).toMatch(/^[a-z-]+$/);
  });

  it('puts the pending badge on owner Requests and the reports badge on admin Moderation', () => {
    expect(navFor('owner').tabs.at(-1)?.badge).toBe('pending');
    expect(navFor('admin').tabs.at(-1)?.badge).toBe('reports');
  });
});
