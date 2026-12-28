/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** API base URL, default "/api". */
  readonly VITE_API_BASE_URL?: string;
  /** "1" only in the Capacitor build (npm run build:native): bearer sessions, native push and scanner. */
  readonly VITE_NATIVE?: string;
  /** "true" only for Playwright runs: exposes window.__bossE2E on the scan page. */
  readonly VITE_E2E_HOOKS?: string;
  /** "1" shows the preview pages (sample data) in a production build, for example on staging. */
  readonly VITE_PREVIEW_PAGES?: string;
}
