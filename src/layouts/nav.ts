import type { ComponentType } from 'react';
import {
  ArrowLeftRight,
  Bell,
  Bookmark,
  CalendarCheck,
  CalendarDays,
  Clock,
  Flame,
  HeartHandshake,
  LayoutDashboard,
  type LucideProps,
  ScanLine,
  User,
  UserCheck,
  Users,
} from 'lucide-react';
import type { Role } from '@contract';

export interface NavItem {
  to: string;
  labelKey: string;
  icon: ComponentType<LucideProps>;
  /** Which live count to show next to the label. */
  badge?: 'pendingRequests' | 'unreadNotifications';
}

const overview = (to: string): NavItem => ({
  to,
  labelKey: 'nav.overview',
  icon: LayoutDashboard,
});

const staff: NavItem = { to: '/admin/users', labelKey: 'nav.staff', icon: Users };
const roster: NavItem = { to: '/admin/roster', labelKey: 'nav.weeklyRoster', icon: CalendarDays };
const attendance: NavItem = {
  to: '/admin/attendance',
  labelKey: 'nav.attendance',
  icon: UserCheck,
};
const community: NavItem = { to: '/admin/moderation', labelKey: 'nav.community', icon: Flame };

// Decision 5 (owner-only: shift settings, requests) is unchanged; routes stay guarded too.
export const NAV: Record<Role, NavItem[]> = {
  owner: [
    overview('/admin/overview'),
    staff,
    roster,
    { to: '/admin/shift-settings', labelKey: 'nav.shiftManagement', icon: Clock },
    attendance,
    {
      to: '/admin/requests',
      labelKey: 'nav.swapDayOff',
      icon: ArrowLeftRight,
      badge: 'pendingRequests',
    },
    community,
  ],
  admin: [overview('/admin/overview'), staff, roster, attendance, community],
  trainer: [
    overview('/trainer/overview'),
    { to: '/trainer/roster', labelKey: 'nav.mySchedule', icon: CalendarDays },
    { to: '/trainer/requests', labelKey: 'nav.swapDayOff', icon: ArrowLeftRight },
    { to: '/trainer/scan', labelKey: 'nav.scan', icon: ScanLine },
    {
      to: '/trainer/notifications',
      labelKey: 'nav.notifications',
      icon: Bell,
      badge: 'unreadNotifications',
    },
    { to: '/trainer/profile', labelKey: 'nav.profile', icon: User },
  ],
  member: [
    { to: '/member/feed', labelKey: 'nav.communityFeed', icon: Flame },
    { to: '/member/buddy', labelKey: 'nav.partnerMatching', icon: HeartHandshake },
    { to: '/member/book', labelKey: 'nav.jointClasses', icon: CalendarCheck },
    { to: '/member/saved', labelKey: 'nav.saved', icon: Bookmark },
    {
      to: '/member/notifications',
      labelKey: 'nav.notifications',
      icon: Bell,
      badge: 'unreadNotifications',
    },
    { to: '/member/profile', labelKey: 'nav.profile', icon: User },
  ],
};
