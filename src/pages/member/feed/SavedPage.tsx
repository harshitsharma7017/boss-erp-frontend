import { useEffect, useMemo, useRef } from 'react';
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, Bookmark } from 'lucide-react';
import { Page } from '../../../components/ui/Page';
import { Button, Card, EmptyState, LinkButton } from '../../../components/ui/ui';
import { blurhashToDataUrl } from '../../../lib/media/blurhash';
import { LoadError } from '../buddy/QueryState';
import { useSaved } from './feedQueries';
import styles from './Feed.module.css';

function Tile({ post }: { post: import('@contract').Post }) {
  const { t } = useTranslation();
  const photo = post.media[0];
  const placeholder = useMemo(
    () => (photo ? blurhashToDataUrl(photo.blurhash) : undefined),
    [photo],
  );
  if (!photo) return null;
  return (
    <Link
      to={`/member/feed/posts/${post.id}`}
      className={styles.tile}
      style={placeholder ? { backgroundImage: `url(${placeholder})` } : undefined}
    >
      <img
        src={photo.variants.thumb.url}
        width={photo.variants.thumb.width}
        height={photo.variants.thumb.height}
        alt={t('saved.open', { name: post.author.firstName })}
        loading="lazy"
        decoding="async"
      />
    </Link>
  );
}

/** M13: saved posts as a 3-column grid of thumbnails, newest save first. */
export function SavedPage() {
  const { t } = useTranslation();
  const q = useSaved();
  const posts = useMemo(() => q.data?.pages.flatMap((p) => p.posts) ?? [], [q.data]);
  const { hasNextPage, isFetchingNextPage, fetchNextPage } = q;
  const sentinel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = sentinel.current;
    if (!el || !hasNextPage || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) void fetchNextPage();
    });
    io.observe(el);
    return () => io.disconnect();
  }, [hasNextPage, fetchNextPage, posts.length]);

  return (
    <Page icon={Bookmark} title={t('saved.title')} subtitle={t('saved.subtitle')}>
      <div className={styles.detail}>
        <LinkButton to="/member/feed" icon={ArrowLeft} size="sm">
          {t('feed.back')}
        </LinkButton>
        {q.isPending && (
          <div className={styles.grid} role="status" aria-label={t('feed.loading')}>
            {Array.from({ length: 9 }, (_, i) => (
              <span key={i} className={styles.tileSkel} />
            ))}
          </div>
        )}
        {q.isError && <LoadError onRetry={() => void q.refetch()} message={t('feed.loadError')} />}
        {q.data && posts.length === 0 && !hasNextPage && (
          <Card>
            <EmptyState icon={Bookmark} title={t('saved.empty')} />
          </Card>
        )}
        {posts.length > 0 && (
          <ul className={styles.grid} aria-label={t('saved.title')}>
            {posts.map((p) => (
              <li key={p.id}>
                <Tile post={p} />
              </li>
            ))}
          </ul>
        )}
        {hasNextPage && (
          <div ref={sentinel}>
            <Button disabled={isFetchingNextPage} onClick={() => void fetchNextPage()}>
              {t('feed.more')}
            </Button>
          </div>
        )}
      </div>
    </Page>
  );
}
