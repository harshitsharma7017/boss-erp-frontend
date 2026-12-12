import { defineConfig, devices } from '@playwright/test';

// Needs the API on http://localhost:4000 (seeded; SEED_PASSWORD if it is not the default). Vite's dev proxy forwards
// /api and /media to it, so the browser sees one origin and cookies work.
// E2E_PORT lets you run beside a dev server that already uses 5173.
const PORT = Number(process.env.E2E_PORT ?? 5173);

export default defineConfig({
  testDir: './e2e',
  // The Stitch v3 screenshot capture (e2e/visual-v3.spec.ts) runs only with VISUAL_RUN=1.
  grepInvert: process.env.VISUAL_RUN ? undefined : /@visual/,
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    // --bypass-lock: Vite refuses a second dev server per project unless told otherwise.
    command: `npx vite --port ${PORT} --strictPort${process.env.E2E_PORT ? ' --bypass-lock' : ''}`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
    // Exposes window.__bossE2E (scan page) to the specs; never set for a normal build.
    env: { VITE_E2E_HOOKS: 'true' },
  },
});
