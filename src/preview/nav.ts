import { Globe, MessageSquareText, Trophy } from 'lucide-react';
import type { Role } from '@contract';
import type { NavItem, NavSection } from '../shell/nav';
import { previewEnabled } from './flag';

// Each preview page adds its item here (label in the main json under preview.nav). No count badges and no
// bottom tabs. When a page is wired to a real API its item moves to its planned section in shell/nav.ts.
const item = (to: string, key: string, icon: NavItem['icon']): NavItem => ({
  to,
  labelKey: `preview.nav.${key}`,
  shortKey: `preview.nav.${key}`,
  icon,
});
const MESSAGING = item('/admin/messaging', 'messaging', MessageSquareText);
const SITE = item('/site', 'site', Globe);
const CHALLENGES = item('/member/challenges', 'challenges', Trophy);

const ITEMS: Record<Role, NavItem[]> = {
  owner: [MESSAGING, SITE],
  admin: [SITE],
  trainer: [],
  member: [CHALLENGES],
};

/** The "Coming soon" drawer and sidebar section for a role: last in the list, absent when the flag is off or it has no items. */
export function previewSections(role: Role): NavSection[] {
  const items = ITEMS[role];
  return previewEnabled() && items.length > 0 ? [{ labelKey: 'preview.nav.section', items }] : [];
}
