import type { RouteObject } from 'react-router';
import { previewEnabled } from './flag';

// Preview pages for the member and trainer shells and the public site. Each page adds one entry here
// (`lazy: () => previewRoute(() => import('...'))`). With the flag off nothing is registered, so the paths
// fall through to the role's usual redirect.
const member: RouteObject[] = [];
const trainer: RouteObject[] = [];
const pub: RouteObject[] = [];

export const memberPreviewRoutes = (): RouteObject[] => (previewEnabled() ? member : []);
export const trainerPreviewRoutes = (): RouteObject[] => (previewEnabled() ? trainer : []);
/** Top level, outside RequireRole and AppShell (the sample website). */
export const publicPreviewRoutes = (): RouteObject[] => (previewEnabled() ? pub : []);
