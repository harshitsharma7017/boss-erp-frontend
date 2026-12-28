import {
  Activity,
  Bell,
  Bookmark,
  Building2,
  CalendarCheck,
  CalendarDays,
  CalendarHeart,
  ChartColumn,
  ClipboardList,
  Clock,
  Gauge,
  HandCoins,
  House,
  IdCard,
  Receipt,
  RefreshCw,
  Tags,
  UsersRound,
  LayoutDashboard,
  ListChecks,
  MessageSquare,
  MessagesSquare,
  QrCode,
  Salad,
  ShieldAlert,
  ScanLine,
  ArrowLeftRight,
  UserPlus,
  PhoneCall,
  Trophy,
  UserX,
  Droplets,
  Star,
  TrendingUp,
  Users,
  type LucideIcon,
} from 'lucide-react';
import type { Role } from '@contract';
import { previewSections } from '../preview/nav';

export type BadgeKey = 'pending' | 'unread' | 'invites' | 'reports' | 'followUps' | 'renewals';

export interface NavItem {
  to: string;
  labelKey: string;
  /** Short label for the phone bottom bar (Stitch uses one word). */
  shortKey: string;
  icon: LucideIcon;
  /** Illustrated PNG for the phone bottom bar (public/icons/nav/<tabIcon>.png); only tab items have one. */
  tabIcon?: string;
  /** Phone tab bar only: drawn as the raised circular centre button (members' Check in). */
  raised?: boolean;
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
  tabIcon: 'overview',
};
const STAFF: NavItem = {
  to: '/admin/users',
  labelKey: 'nav.staffDirectory',
  shortKey: 'nav.staffShort',
  icon: Users,
  tabIcon: 'staff',
};
/** Front-desk inquiries (owner and admin). Not a tab: the bottom bar stays at five. */
const INQUIRIES: NavItem = {
  to: '/admin/inquiries',
  labelKey: 'nav.inquiries',
  shortKey: 'nav.inquiriesShort',
  icon: ClipboardList,
  badge: 'followUps',
};
/** Business: members, payments and the catalogue (owner and admin). Sidebar and drawer only, never tabs. */
const MEMBERS: NavItem = {
  to: '/admin/members',
  labelKey: 'nav.members',
  shortKey: 'nav.membersShort',
  icon: UsersRound,
};
/** Due plus overdue members; the badge is the sum. */
const RENEWALS: NavItem = {
  to: '/admin/renewals',
  labelKey: 'nav.renewals',
  shortKey: 'nav.renewalsShort',
  icon: RefreshCw,
  badge: 'renewals',
};
const PAYMENTS: NavItem = {
  to: '/admin/payments',
  labelKey: 'nav.payments',
  shortKey: 'nav.paymentsShort',
  icon: Receipt,
};
const CATALOG: NavItem = {
  to: '/admin/catalog',
  labelKey: 'nav.catalog',
  shortKey: 'nav.catalogShort',
  icon: Tags,
};
const TRAINER_LOAD: NavItem = {
  to: '/admin/trainers',
  labelKey: 'nav.trainerLoad',
  shortKey: 'nav.trainerLoadShort',
  icon: Gauge,
};
/** Owner only: what the gym spends. */
const EXPENSES: NavItem = {
  to: '/admin/expenses',
  labelKey: 'nav.expenses',
  shortKey: 'nav.expensesShort',
  icon: HandCoins,
};
/** Owner only: income, expenses, profit and dues by month. */
const REPORTS: NavItem = {
  to: '/admin/reports',
  labelKey: 'nav.reports',
  shortKey: 'nav.reportsShort',
  icon: ChartColumn,
};
const AI_CALLS: NavItem = {
  to: '/admin/ai-calls',
  labelKey: 'nav.aiCalls',
  shortKey: 'nav.aiCallsShort',
  icon: PhoneCall,
};
const ABSENCES: NavItem = {
  to: '/admin/absences',
  labelKey: 'nav.absences',
  shortKey: 'nav.absencesShort',
  icon: UserX,
};
const TEAM: NavItem = {
  to: '/admin/team',
  labelKey: 'nav.team',
  shortKey: 'nav.teamShort',
  icon: UsersRound,
};
const business = (owner: boolean): NavSection => ({
  labelKey: 'nav.sectionBusiness',
  items: [
    MEMBERS,
    RENEWALS,
    PAYMENTS,
    CATALOG,
    TRAINER_LOAD,
    ...(owner ? [EXPENSES, REPORTS] : []),
    TEAM,
  ],
});
/** Owner only: the gyms (branches) of the business. */
const GYMS: NavItem = {
  to: '/admin/gyms',
  labelKey: 'nav.gyms',
  shortKey: 'nav.gymsShort',
  icon: Building2,
};
const ROSTER: NavItem = {
  to: '/admin/roster',
  labelKey: 'nav.weeklyRoster',
  shortKey: 'nav.rosterShort',
  icon: CalendarDays,
  tabIcon: 'roster',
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
  tabIcon: 'attendance',
};
const REQUESTS: NavItem = {
  to: '/admin/requests',
  labelKey: 'nav.swapDayOff',
  shortKey: 'nav.requestsShort',
  icon: ArrowLeftRight,
  tabIcon: 'requests',
  badge: 'pending',
};

const MODERATION: NavItem = {
  to: '/admin/moderation',
  labelKey: 'nav.moderation',
  shortKey: 'nav.moderationShort',
  icon: ShieldAlert,
  tabIcon: 'moderation',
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
  tabIcon: 'overview',
};
const T_ROSTER: NavItem = {
  to: '/trainer/roster',
  labelKey: 'nav.myRoster',
  shortKey: 'nav.rosterShort',
  icon: CalendarDays,
  tabIcon: 'roster',
};
const T_CLIENTS: NavItem = {
  to: '/trainer/clients',
  labelKey: 'nav.clients',
  shortKey: 'nav.clientsShort',
  icon: UsersRound,
};
const T_WORK: NavItem = {
  to: '/trainer/work',
  labelKey: 'nav.myWork',
  shortKey: 'nav.myWorkShort',
  icon: ListChecks,
};
const T_REQUESTS: NavItem = {
  to: '/trainer/requests',
  labelKey: 'nav.requests',
  shortKey: 'nav.requestsShort',
  icon: ArrowLeftRight,
  tabIcon: 'requests',
};
const T_SCAN: NavItem = {
  to: '/trainer/scan',
  labelKey: 'nav.scan',
  shortKey: 'nav.scanShort',
  icon: QrCode,
  tabIcon: 'scan',
};
const NOTIFICATIONS = (base: string): NavItem => ({
  to: `${base}/notifications`,
  labelKey: 'nav.notifications',
  shortKey: 'nav.alertsShort',
  icon: Bell,
  tabIcon: 'alerts',
  badge: 'unread',
});

const M_HOME: NavItem = {
  to: '/member/home',
  labelKey: 'nav.home',
  shortKey: 'nav.homeShort',
  icon: House,
  tabIcon: 'home',
};
const M_MEMBERSHIP: NavItem = {
  to: '/member/membership',
  labelKey: 'nav.membership',
  shortKey: 'nav.membershipShort',
  icon: IdCard,
};
const M_DIET: NavItem = {
  to: '/member/diet',
  labelKey: 'nav.diet',
  shortKey: 'nav.diet',
  icon: Salad,
};
const M_PROGRESS: NavItem = {
  to: '/member/progress',
  labelKey: 'nav.progress',
  shortKey: 'nav.progressShort',
  icon: TrendingUp,
};
const M_LEVELS: NavItem = {
  to: '/member/levels',
  labelKey: 'nav.levels',
  shortKey: 'nav.levelsShort',
  icon: Star,
};
const M_WATER: NavItem = {
  to: '/member/water',
  labelKey: 'nav.water',
  shortKey: 'nav.waterShort',
  icon: Droplets,
};
const M_PLAN: NavItem = {
  to: '/member/plan',
  labelKey: 'nav.plan',
  shortKey: 'nav.planShort',
  icon: ClipboardList,
};
const M_EVENTS: NavItem = {
  to: '/member/events',
  labelKey: 'nav.events',
  shortKey: 'nav.events',
  icon: CalendarHeart,
};
const M_CHALLENGES: NavItem = {
  to: '/member/challenges',
  labelKey: 'nav.challenges',
  shortKey: 'nav.challenges',
  icon: Trophy,
};
const M_CHECKIN: NavItem = {
  to: '/member/check-in',
  labelKey: 'nav.checkIn',
  shortKey: 'nav.checkIn',
  icon: ScanLine,
  raised: true,
};
const M_FEED: NavItem = {
  to: '/member/feed',
  labelKey: 'nav.communityFeed',
  shortKey: 'nav.communityShort',
  icon: MessageSquare,
  tabIcon: 'community',
};
const M_BUDDY: NavItem = {
  to: '/member/buddy',
  labelKey: 'nav.partnerMatching',
  shortKey: 'nav.partnersShort',
  icon: UserPlus,
  tabIcon: 'partners',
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

/**
 * `sections` feed the sidebar and the phone drawer; `tabs` the bottom bar. The member's raised
 * Check in is a tab only: the drawer and sidebar do not repeat it (the Home streak card links to it).
 */
export function navFor(role: Role): { sections: NavSection[]; tabs: NavItem[] } {
  switch (role) {
    case 'owner':
      return {
        sections: [
          {
            labelKey: 'nav.sectionOperations',
            items: [
              OVERVIEW,
              GYMS,
              STAFF,
              INQUIRIES,
              AI_CALLS,
              ROSTER,
              SHIFTS,
              ATTENDANCE,
              ABSENCES,
              REQUESTS,
            ],
          },
          business(true),
          { labelKey: 'nav.sectionCommunity', items: [A_COMMUNITY, A_EVENTS, MODERATION] },
          ...previewSections('owner'),
        ],
        tabs: [OVERVIEW, ROSTER, STAFF, ATTENDANCE, REQUESTS],
      };
    case 'admin':
      return {
        sections: [
          {
            labelKey: 'nav.sectionOperations',
            items: [OVERVIEW, STAFF, INQUIRIES, AI_CALLS, ROSTER, ATTENDANCE, ABSENCES],
          },
          business(false),
          { labelKey: 'nav.sectionCommunity', items: [A_COMMUNITY, A_EVENTS, MODERATION] },
          ...previewSections('admin'),
        ],
        tabs: [OVERVIEW, ROSTER, STAFF, ATTENDANCE, MODERATION],
      };
    case 'trainer':
      return {
        sections: [
          {
            labelKey: 'nav.sectionTrainer',
            items: [
              T_OVERVIEW,
              T_ROSTER,
              T_CLIENTS,
              T_WORK,
              T_REQUESTS,
              T_SCAN,
              NOTIFICATIONS('/trainer'),
            ],
          },
          ...previewSections('trainer'),
        ],
        tabs: [T_OVERVIEW, T_ROSTER, T_REQUESTS, T_SCAN, NOTIFICATIONS('/trainer')],
      };
    case 'member':
      return {
        sections: [
          {
            labelKey: 'nav.sectionCommunity',
            items: [
              M_HOME,
              M_DIET,
              M_WATER,
              M_PROGRESS,
              M_LEVELS,
              M_PLAN,
              M_MEMBERSHIP,
              M_FEED,
              M_BUDDY,
              M_BOOK,
              M_EVENTS,
              M_CHALLENGES,
              M_SAVED,
              NOTIFICATIONS('/member'),
            ],
          },
          ...previewSections('member'),
        ],
        tabs: [M_HOME, M_FEED, M_CHECKIN, M_BUDDY, NOTIFICATIONS('/member')],
      };
  }
}
