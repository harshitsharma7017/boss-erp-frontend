import { Navigate, Outlet, type RouteObject } from 'react-router';
import { RequireRole } from './components/RequireRole';
import { RootRedirect } from './components/RootRedirect';
import { AppShell } from './shell/AppShell';
import { Login } from './pages/Login';
import { HomePage } from './pages/member/home/HomePage';
import { loadFeedPage } from './pages/member/home/prefetchFeed';
import { SavedPage } from './pages/member/feed/SavedPage';
import { PostDetailPage } from './pages/member/feed/PostDetailPage';
import { NotificationsPage } from './pages/notifications/NotificationsPage';
import { memberPreviewRoutes, publicPreviewRoutes, trainerPreviewRoutes } from './preview/routes';
import { previewRoute } from './preview/previewLazy';

const buddyHome =
  (view: 'discover' | 'invites' | 'matches' = 'discover') =>
  () =>
    import('./pages/member/buddy/BuddyHome').then((m) => ({
      Component: () => <m.BuddyHome view={view} />,
    }));

// The sign-in and cold-open pages are in the entry chunk; the rest load on first visit (the service
// worker precaches them all).
export const routes: RouteObject[] = [
  { path: '/', element: <RootRedirect /> },
  { path: '/login', element: <Login /> },
  {
    path: '/change-password',
    lazy: () => import('./pages/ChangePassword').then((m) => ({ Component: m.ChangePassword })),
  },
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
      {
        path: 'overview',
        lazy: () =>
          import('./pages/trainer/Overview').then((m) => ({ Component: m.TrainerOverview })),
      },
      {
        path: 'roster',
        lazy: () => import('./pages/trainer/MyRoster').then((m) => ({ Component: m.MyRoster })),
      },
      {
        path: 'requests',
        lazy: () =>
          import('./pages/trainer/requests/RequestsTab').then((m) => ({
            Component: m.RequestsTab,
          })),
      },
      {
        path: 'requests/new',
        lazy: () =>
          import('./pages/trainer/requests/NewRequest').then((m) => ({ Component: m.NewRequest })),
      },
      {
        path: 'scan',
        lazy: () => import('./pages/trainer/Scan').then((m) => ({ Component: m.Scan })),
      },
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
      {
        path: 'profile',
        lazy: () => import('./pages/Profile').then((m) => ({ Component: m.Profile })),
      },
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
      { path: 'buddy', lazy: buddyHome() },
      { path: 'buddy/invites', lazy: buddyHome('invites') },
      { path: 'buddy/matches', lazy: buddyHome('matches') },
      {
        path: 'buddy/matches/:id',
        lazy: () =>
          import('./pages/member/buddy/MatchDetail').then((m) => ({ Component: m.MatchDetail })),
      },
      {
        path: 'buddy/profile',
        lazy: () =>
          import('./pages/member/buddy/BuddyProfileForm').then((m) => ({
            Component: m.BuddyProfileForm,
          })),
      },
      {
        path: 'buddy/privacy',
        lazy: () =>
          import('./pages/member/buddy/PrivacyNote').then((m) => ({ Component: m.PrivacyNote })),
      },
      {
        path: 'buddy/blocked',
        lazy: () =>
          import('./pages/member/buddy/BlockedList').then((m) => ({ Component: m.BlockedList })),
      },
      {
        path: 'book',
        lazy: () =>
          import('./pages/member/buddy/BookingsPage').then((m) => ({ Component: m.BookingsPage })),
      },
      { path: 'saved', element: <SavedPage /> },
      {
        path: 'profile',
        lazy: () => import('./pages/Profile').then((m) => ({ Component: m.Profile })),
      },
      { path: 'notifications', element: <NotificationsPage /> },
      ...memberPreviewRoutes(),
    ],
  },
  ...publicPreviewRoutes(),
];
