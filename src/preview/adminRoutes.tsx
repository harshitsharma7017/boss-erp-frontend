import { Suspense, type ComponentType, type ReactElement } from 'react';
import { Route } from 'react-router';
import { Loading } from '../components/Loading';
import { previewLazy } from './previewLazy';

// Owner and admin preview pages, mounted by admin/routes.tsx (so they sit in the admin chunk). Each page adds
// one <Route> here, lazy through previewLazy and wrapped in <Suspense>. Built only when the flag is on, so a
// production build without the flag drops every preview chunk. The flag test is written inline (the same
// expression as previewEnabled() in ./flag) because the bundler does not fold a function call.
const page = (path: string, Lazy: ComponentType) => (
  <Route
    key={path}
    path={path}
    element={
      <Suspense fallback={<Loading />}>
        <Lazy />
      </Suspense>
    }
  />
);

function inShell(): ReactElement[] {
  return [
    page(
      'team',
      previewLazy(() => import('../admin/team/TeamPage')),
    ),
    page(
      'absences',
      previewLazy(() => import('../admin/absences/AbsencesPage')),
    ),
    page(
      'ai-calls',
      previewLazy(() => import('../admin/ai-calls/AiCallsPage')),
    ),
  ];
}
function ownerOnly(): ReactElement[] {
  return [
    page(
      'messaging',
      previewLazy(() => import('../admin/messaging/MessagingPage')),
    ),
  ];
}
function outsideShell(): ReactElement[] {
  return [
    page(
      'staff-code-preview',
      previewLazy(() => import('../admin/staffcode/StaffCodePreviewPage')),
    ),
  ];
}

export const adminPreviewRoutes = (): ReactElement[] =>
  import.meta.env.DEV || import.meta.env.VITE_PREVIEW_PAGES === '1' ? inShell() : [];
export const adminOwnerPreviewRoutes = (): ReactElement[] =>
  import.meta.env.DEV || import.meta.env.VITE_PREVIEW_PAGES === '1' ? ownerOnly() : [];
/** Full-screen pages next to the desk kiosk. */
export const adminKioskPreviewRoutes = (): ReactElement[] =>
  import.meta.env.DEV || import.meta.env.VITE_PREVIEW_PAGES === '1' ? outsideShell() : [];
