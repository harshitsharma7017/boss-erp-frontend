/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** API base URL, default "/api". */
  readonly VITE_API_BASE_URL?: string;
  /** "true" only for Playwright runs: exposes window.__bossE2E on the scan page. */
  readonly VITE_E2E_HOOKS?: string;
}
