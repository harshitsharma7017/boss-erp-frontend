import {
  Activity,
  Bell,
  Bookmark,
  CalendarCheck,
  CalendarDays,
  CalendarHeart,
  Clock,
  House,
  LayoutDashboard,
  MessageSquare,
  MessagesSquare,
  QrCode,
  ShieldAlert,
  ScanLine,
  ArrowLeftRight,
  UserPlus,
  Users,
  type LucideIcon,
} from 'lucide-react';
import type { Role } from '@contract';

export type BadgeKey = 'pending' | 'unread' | 'invites' | 'reports';

export interface NavItem {
  to: string;
  labelKey: string;
  /** Short label for the phone bottom bar (Stitch uses one word). */
  shortKey: string;
  icon: LucideIcon;
  badge?: BadgeKey;
}

export interface NavSection {
  labelKey: string;
  items: NavItem[];
}

/** Items per role: only screens that exist for that role. Screens with no backend yet are not listed. */
export const OVERVIEW: NavItem = {
  to: '/admin/overview',
  labelKey: 'nav.overview',
  shortKey: 'nav.overviewShort',
  icon: LayoutDashboard,
};
const STAFF: NavItem = {
  to: '/admin/users',
  labelKey: 'nav.staffDirectory',
  shortKey: 'nav.staffShort',
  icon: Users,
};
const ROSTER: NavItem = {
  to: '/admin/roster',
  labelKey: 'nav.weeklyRoster',
  shortKey: 'nav.rosterShort',
  icon: CalendarDays,
};
const SHIFTS: NavItem = {
  to: '/admin/shift-settings',
  labelKey: 'nav.shiftManagement',
  shortKey: 'nav.shiftsShort',
  icon: Clock,
};
const ATTENDANCE: NavItem = {
  to: '/admin/attendance',
  labelKey: 'nav.attendance',
  shortKey: 'nav.attendShort',
  icon: ScanLine,
};
const REQUESTS: NavItem = {
  to: '/admin/requests',
  labelKey: 'nav.swapDayOff',
  shortKey: 'nav.requestsShort',
  icon: ArrowLeftRight,
  badge: 'pending',
};

const MODERATION: NavItem = {
  to: '/admin/moderation',
  labelKey: 'nav.moderation',
  shortKey: 'nav.moderationShort',
  icon: ShieldAlert,
  badge: 'reports',
};

const A_EVENTS: NavItem = {
  to: '/admin/events',
  labelKey: 'nav.events',
  shortKey: 'nav.events',
  icon: CalendarDays,
};

const A_COMMUNITY: NavItem = {
  to: '/admin/community',
  labelKey: 'nav.community',
  shortKey: 'nav.community',
  icon: MessagesSquare,
};

export const T_OVERVIEW: NavItem = {
  to: '/trainer/overview',
  labelKey: 'nav.trainerPortal',
  shortKey: 'nav.overviewShort',
  icon: Activity,
};
const T_ROSTER: NavItem = {
  to: '/trainer/roster',
  labelKey: 'nav.myRoster',
  shortKey: 'nav.rosterShort',
  icon: CalendarDays,
};
const T_REQUESTS: NavItem = {
  to: '/trainer/requests',
  labelKey: 'nav.requests',
  shortKey: 'nav.requestsShort',
  icon: ArrowLeftRight,
};
const T_SCAN: NavItem = {
  to: '/trainer/scan',
  labelKey: 'nav.scan',
  shortKey: 'nav.scanShort',
  icon: QrCode,
};
const NOTIFICATIONS = (base: string): NavItem => ({
  to: `${base}/notifications`,
  labelKey: 'nav.notifications',
  shortKey: 'nav.alertsShort',
  icon: Bell,
  badge: 'unread',
});

const M_HOME: NavItem = {
  to: '/member/home',
  labelKey: 'nav.home',
  shortKey: 'nav.homeShort',
  icon: House,
};
const M_EVENTS: NavItem = {
  to: '/member/events',
  labelKey: 'nav.events',
  shortKey: 'nav.events',
  icon: CalendarHeart,
};
const M_CHECKIN: NavItem = {
  to: '/member/check-in',
  labelKey: 'nav.checkIn',
  shortKey: 'nav.checkIn',
  icon: ScanLine,
};
const M_FEED: NavItem = {
  to: '/member/feed',
  labelKey: 'nav.communityFeed',
  shortKey: 'nav.communityShort',
  icon: MessageSquare,
};
const M_BUDDY: NavItem = {
  to: '/member/buddy',
  labelKey: 'nav.partnerMatching',
  shortKey: 'nav.partnersShort',
  icon: UserPlus,
  badge: 'invites',
};
const M_BOOK: NavItem = {
  to: '/member/book',
  labelKey: 'nav.jointBooking',
  shortKey: 'nav.bookShort',
  icon: CalendarCheck,
};

const M_SAVED: NavItem = {
  to: '/member/saved',
  labelKey: 'nav.savedPosts',
  shortKey: 'nav.saved',
  icon: Bookmark,
};

export function navFor(role: Role): { sections: NavSection[]; tabs: NavItem[] } {
  switch (role) {
    case 'owner':
      return {
        sections: [
          {
            labelKey: 'nav.sectionOperations',
            items: [OVERVIEW, STAFF, ROSTER, SHIFTS, ATTENDANCE, REQUESTS],
          },
          { labelKey: 'nav.sectionCommunity', items: [A_COMMUNITY, A_EVENTS, MODERATION] },
        ],
        tabs: [OVERVIEW, ROSTER, STAFF, ATTENDANCE],
      };
    case 'admin':
      return {
        sections: [
          { labelKey: 'nav.sectionOperations', items: [OVERVIEW, STAFF, ROSTER, ATTENDANCE] },
          { labelKey: 'nav.sectionCommunity', items: [A_COMMUNITY, A_EVENTS, MODERATION] },
        ],
        tabs: [OVERVIEW, ROSTER, STAFF, ATTENDANCE],
      };
    case 'trainer':
      return {
        sections: [
          {
            labelKey: 'nav.sectionTrainer',
            items: [T_OVERVIEW, T_ROSTER, T_REQUESTS, T_SCAN, NOTIFICATIONS('/trainer')],
          },
        ],
        tabs: [T_OVERVIEW, T_ROSTER, T_REQUESTS, T_SCAN],
      };
    case 'member':
      return {
        sections: [
          {
            labelKey: 'nav.sectionCommunity',
            items: [
              M_HOME,
              M_FEED,
              M_BUDDY,
              M_BOOK,
              M_EVENTS,
              M_CHECKIN,
              M_SAVED,
              NOTIFICATIONS('/member'),
            ],
          },
        ],
        // Home, Community, Partners, Alerts, then More (member dashboard decision).
        tabs: [M_HOME, M_FEED, M_BUDDY, NOTIFICATIONS('/member')],
      };
  }
}
