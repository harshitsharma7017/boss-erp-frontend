/** The Community feed chunk. Home loads it once the browser is idle, so the Community tab opens at once. */
export const loadFeedPage = () => import('../feed/FeedPage');

export function prefetchFeedWhenIdle(): () => void {
  if ('requestIdleCallback' in window) {
    const id = requestIdleCallback(() => void loadFeedPage(), { timeout: 4000 });
    return () => cancelIdleCallback(id);
  }
  // Safari has no requestIdleCallback.
  const id = setTimeout(() => void loadFeedPage(), 2000);
  return () => clearTimeout(id);
}
