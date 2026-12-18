import { afterEach, describe, expect, it, vi } from 'vitest';
import { ROLES } from '@contract';
import { navFor } from '../shell/nav';
import {
  adminKioskPreviewRoutes,
  adminOwnerPreviewRoutes,
  adminPreviewRoutes,
} from './adminRoutes';
import { memberPreviewRoutes, publicPreviewRoutes, trainerPreviewRoutes } from './routes';

const SECTION = 'preview.nav.section';
afterEach(() => vi.unstubAllEnvs());

describe('preview wiring', () => {
  it.each(ROLES)(
    '%s: "Coming soon" is the last drawer section and the tabs are unchanged',
    (role) => {
      const { sections, tabs } = navFor(role);
      expect(tabs).toHaveLength(5);
      const at = sections.findIndex((s) => s.labelKey === SECTION);
      if (at >= 0) expect(at).toBe(sections.length - 1);
      // Never a count badge in the preview section, and never a bottom tab.
      const preview = sections[at]?.items ?? [];
      for (const item of preview) {
        expect(item.badge).toBeUndefined();
        expect(tabs).not.toContain(item);
      }
    },
  );

  it('with the flag on the sample website is a top-level route, outside any role guard', () => {
    expect(publicPreviewRoutes().map((r) => r.path)).toEqual(['/site']);
    expect(publicPreviewRoutes()[0]).not.toHaveProperty('element');
  });

  it('with the flag off there is no section, no nav item and no route', () => {
    vi.stubEnv('DEV', false);
    vi.stubEnv('VITE_PREVIEW_PAGES', '');
    for (const role of ROLES) {
      expect(navFor(role).sections.map((s) => s.labelKey)).not.toContain(SECTION);
    }
    for (const list of [
      memberPreviewRoutes(),
      trainerPreviewRoutes(),
      publicPreviewRoutes(),
      adminPreviewRoutes(),
      adminOwnerPreviewRoutes(),
      adminKioskPreviewRoutes(),
    ]) {
      expect(list).toEqual([]);
    }
  });
});
