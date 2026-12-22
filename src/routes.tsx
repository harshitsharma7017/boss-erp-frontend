import { Navigate, Outlet, type RouteObject } from 'react-router';
import { RequireRole } from './components/RequireRole';
import { RootRedirect } from './components/RootRedirect';
import { AppShell } from './shell/AppShell';
import { ChangePassword } from './pages/ChangePassword';
import { Login } from './pages/Login';
import { Profile } from './pages/Profile';
import { HomePage } from './pages/member/home/HomePage';
import { loadFeedPage } from './pages/member/home/prefetchFeed';
import { SavedPage } from './pages/member/feed/SavedPage';
import { PostDetailPage } from './pages/member/feed/PostDetailPage';
import { BuddyHome } from './pages/member/buddy/BuddyHome';
import { BlockedList } from './pages/member/buddy/BlockedList';
import { BookingsPage } from './pages/member/buddy/BookingsPage';
import { MatchDetail } from './pages/member/buddy/MatchDetail';
import { BuddyProfileForm } from './pages/member/buddy/BuddyProfileForm';
import { PrivacyNote } from './pages/member/buddy/PrivacyNote';
import { NotificationsPage } from './pages/notifications/NotificationsPage';
import { NewRequest } from './pages/trainer/requests/NewRequest';
import { RequestsTab } from './pages/trainer/requests/RequestsTab';
import { Scan } from './pages/trainer/Scan';
import { MyRoster } from './pages/trainer/MyRoster';
import { TrainerOverview } from './pages/trainer/Overview';
import { memberPreviewRoutes, publicPreviewRoutes, trainerPreviewRoutes } from './preview/routes';
import { previewRoute } from './preview/previewLazy';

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
        <AppShell />
      </RequireRole>
    ),
    children: [
      { index: true, element: <Navigate to="overview" replace /> },
      { path: 'overview', element: <TrainerOverview /> },
      { path: 'roster', element: <MyRoster /> },
      { path: 'requests', element: <RequestsTab /> },
      { path: 'requests/new', element: <NewRequest /> },
      { path: 'scan', element: <Scan /> },
      {
        path: 'clients',
        lazy: () =>
          import('./pages/trainer/clients/ClientsPage').then((m) => ({ Component: m.default })),
      },
      {
        path: 'work',
        lazy: () => previewRoute(() => import('./pages/trainer/work/MyWorkPage')),
      },
      { path: 'notifications', element: <NotificationsPage /> },
      { path: 'profile', element: <Profile /> },
      ...trainerPreviewRoutes(),
    ],
  },
  {
    path: '/member',
    element: (
      <RequireRole roles={['member']}>
        <AppShell />
      </RequireRole>
    ),
    children: [
      { index: true, element: <Navigate to="home" replace /> },
      { path: 'home', element: <HomePage /> },
      // Lazy since members land on Home (plan step 21b); Home prefetches it when idle.
      { path: 'feed', lazy: () => loadFeedPage().then((m) => ({ Component: m.FeedPage })) },
      {
        path: 'feed/new',
        lazy: () =>
          import('./pages/member/feed/NewPostPage').then((m) => ({ Component: m.default })),
      },
      { path: 'feed/posts/:id', element: <PostDetailPage /> },
      {
        path: 'check-in',
        lazy: () =>
          import('./pages/member/checkin/CheckInPage').then((m) => ({ Component: m.default })),
      },
      {
        path: 'events',
        lazy: () =>
          import('./pages/member/events/EventsPage').then((m) => ({ Component: m.default })),
      },
      {
        path: 'events/:id',
        lazy: () =>
          import('./pages/member/events/EventDetailPage').then((m) => ({ Component: m.default })),
      },
      {
        path: 'challenges',
        lazy: () =>
          import('./pages/member/challenges/ChallengesPage').then((m) => ({
            Component: m.default,
          })),
      },
      {
        path: 'diet',
        lazy: () => import('./pages/member/diet/DietPage').then((m) => ({ Component: m.default })),
      },
      {
        path: 'water',
        lazy: () => previewRoute(() => import('./pages/member/water/WaterPage')),
      },
      {
        path: 'progress',
        lazy: () => previewRoute(() => import('./pages/member/progress/ProgressPage')),
      },
      {
        path: 'levels',
        lazy: () => previewRoute(() => import('./pages/member/levels/LevelsPage')),
      },
      {
        path: 'plan',
        lazy: () => previewRoute(() => import('./pages/member/plan/PlanPage')),
      },
      {
        path: 'pass',
        lazy: () => previewRoute(() => import('./pages/member/pass/PassPage')),
      },
      {
        path: 'membership',
        lazy: () =>
          import('./pages/member/membership/MembershipPage').then((m) => ({
            Component: m.default,
          })),
      },
      {
        path: 'payments/:id/receipt',
        lazy: () =>
          import('./pages/member/membership/MemberReceiptPage').then((m) => ({
            Component: m.default,
          })),
      },
      { path: 'buddy', element: <BuddyHome /> },
      { path: 'buddy/invites', element: <BuddyHome view="invites" /> },
      { path: 'buddy/matches', element: <BuddyHome view="matches" /> },
      { path: 'buddy/matches/:id', element: <MatchDetail /> },
      { path: 'buddy/profile', element: <BuddyProfileForm /> },
      { path: 'buddy/privacy', element: <PrivacyNote /> },
      { path: 'buddy/blocked', element: <BlockedList /> },
      { path: 'book', element: <BookingsPage /> },
      { path: 'saved', element: <SavedPage /> },
      { path: 'profile', element: <Profile /> },
      { path: 'notifications', element: <NotificationsPage /> },
      ...memberPreviewRoutes(),
    ],
  },
  ...publicPreviewRoutes(),
];
