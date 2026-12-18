import {
  ClipboardList,
  Globe,
  Droplets,
  ListChecks,
  MessageSquareText,
  PhoneCall,
  Star,
  TrendingUp,
  UserX,
  UsersRound,
} from 'lucide-react';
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
const TEAM = item('/admin/team', 'team', UsersRound);
const ABSENCES = item('/admin/absences', 'absences', UserX);
const MESSAGING = item('/admin/messaging', 'messaging', MessageSquareText);
const AI_CALLS = item('/admin/ai-calls', 'aiCalls', PhoneCall);
const SITE = item('/site', 'site', Globe);
const WORK = item('/trainer/work', 'work', ListChecks);
const PROGRESS = item('/member/progress', 'progress', TrendingUp);
const LEVELS = item('/member/levels', 'levels', Star);
const WATER = item('/member/water', 'water', Droplets);
const PLAN = item('/member/plan', 'plan', ClipboardList);

const ITEMS: Record<Role, NavItem[]> = {
  owner: [TEAM, ABSENCES, AI_CALLS, MESSAGING, SITE],
  admin: [TEAM, ABSENCES, AI_CALLS, SITE],
  trainer: [WORK],
  member: [PROGRESS, LEVELS, WATER, PLAN],
};

/** The "Coming soon" drawer and sidebar section for a role: last in the list, absent when the flag is off or it has no items. */
export function previewSections(role: Role): NavSection[] {
  const items = ITEMS[role];
  return previewEnabled() && items.length > 0 ? [{ labelKey: 'preview.nav.section', items }] : [];
}
