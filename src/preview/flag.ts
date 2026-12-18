// Preview pages (sample data, no API yet) are on in dev, in tests and in e2e; a production build has them
// off unless VITE_PREVIEW_PAGES=1 (staging). Read at call time so a test can switch it with vi.stubEnv.
export const previewEnabled = (): boolean =>
  import.meta.env.DEV || import.meta.env.VITE_PREVIEW_PAGES === '1';
// Routes and lazy imports repeat this expression inline instead of calling the function: the bundler folds the
// expression to `false` in a production build and drops the preview chunks, but not a function call.
