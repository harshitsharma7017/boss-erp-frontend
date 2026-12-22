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

function ownerOnly(): ReactElement[] {
  return [
    page(
      'messaging',
      previewLazy(() => import('../admin/messaging/MessagingPage')),
    ),
  ];
}

export const adminOwnerPreviewRoutes = (): ReactElement[] =>
  import.meta.env.DEV || import.meta.env.VITE_PREVIEW_PAGES === '1' ? ownerOnly() : [];
