import { Outlet, type RouteObject } from 'react-router';
import { Placeholder } from './components/Placeholder';
import { RequireRole } from './components/RequireRole';
import { RootRedirect } from './components/RootRedirect';
import { TabLayout, type Tab } from './layouts/TabLayout';
import { ChangePassword } from './pages/ChangePassword';
import { Login } from './pages/Login';
import { MyRoster } from './pages/trainer/MyRoster';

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

const page = (path: string, titleKey: string): RouteObject => ({
  path,
  element: <Placeholder titleKey={titleKey} />,
});

export const routes: RouteObject[] = [
  { path: '/', element: <RootRedirect /> },
  { path: '/login', element: <Login /> },
  { path: '/change-password', element: <ChangePassword /> },
  {
    // Owner and admin screens are one lazily loaded chunk.
    element: (
      <RequireRole roles={['owner', 'admin']}>
        <Outlet />
      </RequireRole>
    ),
    children: [{ path: '/admin/*', lazy: () => import('./admin/routes') }],
  },
  {
    path: '/trainer',
    element: (
      <RequireRole roles={['trainer']}>
        <TabLayout tabs={trainerTabs} />
      </RequireRole>
    ),
    children: [
      { path: 'roster', element: <MyRoster /> },
      page('requests', 'nav.requests'),
      page('scan', 'nav.scan'),
      page('notifications', 'nav.notifications'),
      page('profile', 'nav.profile'),
    ],
  },
  {
    path: '/member',
    element: (
      <RequireRole roles={['member']}>
        <TabLayout tabs={memberTabs} bellTo="/member/notifications" />
      </RequireRole>
    ),
    children: [
      page('feed', 'nav.feed'),
      page('buddy', 'nav.buddy'),
      page('book', 'nav.book'),
      page('saved', 'nav.saved'),
      page('profile', 'nav.profile'),
      page('notifications', 'nav.notifications'),
    ],
  },
];
