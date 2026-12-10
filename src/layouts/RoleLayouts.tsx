import { useUnreadCount } from '../lib/notifications';
import { TabLayout, type Tab } from './TabLayout';

const trainerTabs: Tab[] = [
  { to: '/trainer/roster', labelKey: 'nav.myRoster' },
  { to: '/trainer/requests', labelKey: 'nav.requests' },
  { to: '/trainer/scan', labelKey: 'nav.scan' },
  { to: '/trainer/notifications', labelKey: 'nav.notifications' },
  { to: '/trainer/profile', labelKey: 'nav.profile' },
];

// Members get notifications as a bell in the header, not a tab (decisions.md).
const memberTabs: Tab[] = [
  { to: '/member/feed', labelKey: 'nav.feed' },
  { to: '/member/buddy', labelKey: 'nav.buddy' },
  { to: '/member/book', labelKey: 'nav.book' },
  { to: '/member/saved', labelKey: 'nav.saved' },
  { to: '/member/profile', labelKey: 'nav.profile' },
];

export function TrainerLayout() {
  const unread = useUnreadCount();
  return <TabLayout tabs={trainerTabs} badges={{ '/trainer/notifications': unread }} />;
}

export function MemberLayout() {
  const unread = useUnreadCount();
  return (
    <TabLayout
      tabs={memberTabs}
      bellTo="/member/notifications"
      badges={{ '/member/notifications': unread }}
    />
  );
}
