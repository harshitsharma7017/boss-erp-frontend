import type { ReactElement } from 'react';
import { previewEnabled } from './flag';

// Owner and admin preview pages, mounted by admin/routes.tsx (so they sit in the admin chunk). Each page adds
// one <Route> here, lazy through previewLazy and wrapped in <Suspense>.
const inShell: ReactElement[] = [];
const ownerOnly: ReactElement[] = [];
const outsideShell: ReactElement[] = [];

export const adminPreviewRoutes = (): ReactElement[] => (previewEnabled() ? inShell : []);
export const adminOwnerPreviewRoutes = (): ReactElement[] => (previewEnabled() ? ownerOnly : []);
/** Full-screen pages next to the desk kiosk. */
export const adminKioskPreviewRoutes = (): ReactElement[] => (previewEnabled() ? outsideShell : []);
