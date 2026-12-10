import { Outlet, type RouteObject } from 'react-router';
import { Placeholder } from './components/Placeholder';
import { RequireRole } from './components/RequireRole';
import { RootRedirect } from './components/RootRedirect';
import { MemberLayout, TrainerLayout } from './layouts/RoleLayouts';
import { ChangePassword } from './pages/ChangePassword';
import { Login } from './pages/Login';
import { NotificationsPage } from './pages/notifications/NotificationsPage';
import { MyRoster } from './pages/trainer/MyRoster';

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
        <TrainerLayout />
      </RequireRole>
    ),
    children: [
      { path: 'roster', element: <MyRoster /> },
      page('requests', 'nav.requests'),
      page('scan', 'nav.scan'),
      { path: 'notifications', element: <NotificationsPage /> },
      page('profile', 'nav.profile'),
    ],
  },
  {
    path: '/member',
    element: (
      <RequireRole roles={['member']}>
        <MemberLayout />
      </RequireRole>
    ),
    children: [
      page('feed', 'nav.feed'),
      page('buddy', 'nav.buddy'),
      page('book', 'nav.book'),
      page('saved', 'nav.saved'),
      page('profile', 'nav.profile'),
      { path: 'notifications', element: <NotificationsPage /> },
    ],
  },
];
