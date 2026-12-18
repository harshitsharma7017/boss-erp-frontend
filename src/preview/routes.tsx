import type { RouteObject } from 'react-router';
import { previewRoute } from './previewLazy';

// Preview pages for the member and trainer shells and the public site. Each page adds one entry to its list
// (`lazy: () => previewRoute(() => import('...'))`). With the flag off nothing is registered, so the paths
// fall through to the role's usual redirect.
//
// The flag test is written inline (the same expression as previewEnabled() in ./flag) so the bundler can
// see it is false in a production build and drop every preview chunk: it does not fold a function call.
// Vitest still switches it at call time with vi.stubEnv.
function member(): RouteObject[] {
  return [
    {
      path: 'progress',
      lazy: () => previewRoute(() => import('../pages/member/progress/ProgressPage')),
    },
    {
      path: 'levels',
      lazy: () => previewRoute(() => import('../pages/member/levels/LevelsPage')),
    },
    {
      path: 'water',
      lazy: () => previewRoute(() => import('../pages/member/water/WaterPage')),
    },
    {
      path: 'plan',
      lazy: () => previewRoute(() => import('../pages/member/plan/PlanPage')),
    },
    {
      path: 'pass',
      lazy: () => previewRoute(() => import('../pages/member/pass/PassPage')),
    },
  ];
}
function trainer(): RouteObject[] {
  return [
    {
      path: 'work',
      lazy: () => previewRoute(() => import('../pages/trainer/work/MyWorkPage')),
    },
  ];
}
function site(): RouteObject[] {
  return [{ path: '/site', lazy: () => previewRoute(() => import('../site/SitePage')) }];
}

export const memberPreviewRoutes = (): RouteObject[] =>
  import.meta.env.DEV || import.meta.env.VITE_PREVIEW_PAGES === '1' ? member() : [];
export const trainerPreviewRoutes = (): RouteObject[] =>
  import.meta.env.DEV || import.meta.env.VITE_PREVIEW_PAGES === '1' ? trainer() : [];
/** Top level, outside RequireRole and AppShell (the sample website). */
export const publicPreviewRoutes = (): RouteObject[] =>
  import.meta.env.DEV || import.meta.env.VITE_PREVIEW_PAGES === '1' ? site() : [];
