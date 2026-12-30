import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { observeElementRect, useVirtualizer } from '@tanstack/react-virtual';
import { useTranslation } from 'react-i18next';
import type { Post } from '@contract';
import { PostCard } from './PostCard';
import { photoSources } from './photoSources';
import styles from './Feed.module.css';

export const TOP_SLOT_HEIGHT = 104;
const PREFETCH_AHEAD = 2;
const LOAD_MORE_WITHIN = 3;
const PHONE_BAR = 56;

/** Height from the scroller's top edge to the bottom of the viewport (minus the phone tab bar). */
function fitHeight(el: HTMLElement | null): number {
  const top = el?.getBoundingClientRect().top ?? 0;
  const phone = window.matchMedia?.('(max-width: 1023px)').matches ?? false;
  const bar = phone ? PHONE_BAR : 0;
  return Math.max(360, Math.round(window.innerHeight - Math.max(top, 0) - bar));
}

/**
 * Snap feed: one post per screen, virtualised (about 5 posts in the DOM), next page when within 3
 * of the end. Item 0 is an optional top slot (the stories row). WAI-ARIA feed pattern.
 */
export function FeedScroller({
  posts,
  hasNext,
  loadingMore,
  onLoadMore,
  topSlot,
}: {
  posts: Post[];
  hasNext: boolean;
  loadingMore: boolean;
  onLoadMore: () => void;
  topSlot?: ReactNode;
}) {
  const { t } = useTranslation();
  const ref = useRef<HTMLDivElement>(null);
  const [height, setHeight] = useState(() => fitHeight(null));
  const offset = topSlot ? 1 : 0;
  const count = posts.length + offset;

  useLayoutEffect(() => {
    const fit = () => setHeight(fitHeight(ref.current));
    fit();
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, []);

  // TanStack Virtual returns unmemoizable functions; they stay inside this component.
  // eslint-disable-next-line react-hooks/incompatible-library
  const virtualizer = useVirtualizer({
    count,
    getScrollElement: () => ref.current,
    estimateSize: (i) => (topSlot && i === 0 ? TOP_SLOT_HEIGHT : height),
    overscan: 2,
    initialRect: { width: 560, height },
    // An element with no layout box (hidden tab, jsdom) falls back to the computed height.
    observeElementRect: (instance, cb) =>
      observeElementRect(instance, (rect) =>
        cb(rect.height === 0 ? { width: rect.width || 560, height } : rect),
      ),
    getItemKey: (i) => (i < offset ? 'top' : (posts[i - offset]?.id ?? i)),
  });
  useEffect(() => virtualizer.measure(), [height, virtualizer]);

  const items = virtualizer.getVirtualItems();
  const first = items[0]?.index ?? 0;
  const last = items[items.length - 1]?.index ?? 0;

  useEffect(() => {
    if (hasNext && !loadingMore && count > 0 && last >= count - LOAD_MORE_WITHIN) onLoadMore();
  }, [hasNext, loadingMore, count, last, onLoadMore]);

  // On a cold open the first photo has the connection to itself: the others wait until it has
  // arrived and the page has loaded (an Image() before that would hold the load event back), or
  // until the member scrolls.
  const [released, setReleased] = useState(false);
  const release = useCallback(() => setReleased(true), []);
  const releaseAfterLoad = useCallback(() => {
    if (document.readyState === 'complete') release();
    else window.addEventListener('load', release, { once: true });
  }, [release]);
  const othersMayLoad = released || !posts[0]?.media[0];

  // Warm the next photos so the swipe never waits on the network.
  useEffect(() => {
    if (!othersMayLoad) return;
    for (let i = first + 1; i <= first + PREFETCH_AHEAD; i++) {
      const photo = posts[i - offset]?.media[0];
      if (!photo) continue;
      const { sizes, srcSet, src } = photoSources(photo);
      const image = new Image();
      // src last, so the browser chooses from the set and does not also fetch src.
      image.sizes = sizes;
      if (srcSet) image.srcset = srcSet;
      image.src = src;
    }
  }, [first, posts, offset, othersMayLoad]);

  return (
    <div
      ref={ref}
      className={styles.scroller}
      style={{ height }}
      role="feed"
      aria-busy={loadingMore}
      aria-label={t('feed.title')}
      tabIndex={0}
      onScroll={release}
    >
      <div className={styles.scrollerInner} style={{ height: virtualizer.getTotalSize() }}>
        {items.map((item) => {
          const isTop = item.index < offset;
          const post = isTop ? undefined : posts[item.index - offset];
          return (
            <div
              key={item.key}
              data-index={item.index}
              className={styles.snapItem}
              style={{ height: item.size, transform: `translateY(${item.start}px)` }}
            >
              {isTop
                ? topSlot
                : post && (
                    <PostCard
                      post={post}
                      snap
                      priority={item.index - offset === 0}
                      {...(item.index === offset
                        ? { onPhotoSettled: releaseAfterLoad }
                        : { holdPhoto: !othersMayLoad })}
                      position={{ index: item.index - offset + 1, total: posts.length }}
                    />
                  )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
