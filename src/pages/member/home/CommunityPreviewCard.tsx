import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import type { MemberDashboard } from '@contract';
import { Avatar, Button, LinkButton } from '../../../components/ui/ui';
import { formatRelative } from '../../../lib/dates';
import { blurhashToDataUrl } from '../../../lib/media/blurhash';
import { useFeedPreview } from './homeQueries';
import styles from './Home.module.css';

/** Below the fold: loads the three newest posts only when the card comes near the screen. */
export function CommunityPreviewCard({ community }: { community: MemberDashboard['community'] }) {
  const { t, i18n } = useTranslation();
  const ref = useRef<HTMLSpanElement>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || near) return;
    if (!('IntersectionObserver' in window)) return; // every supported browser has it
    const io = new IntersectionObserver(
      (entries) => entries.some((e) => e.isIntersecting) && setNear(true),
      {
        rootMargin: '200px',
      },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [near]);
  const feed = useFeedPreview(near && community.eligible);
  const posts = feed.data?.posts ?? [];

  return (
    <section aria-labelledby="community-title" className={styles.section}>
      <span ref={ref} aria-hidden="true" />
      <div className={styles.cardHead}>
        <h2 id="community-title" className={styles.heading}>
          {t('home.community.title')}
        </h2>
        {community.eligible && (
          <Link to="/member/feed" className={styles.more}>
            {t('home.community.open')}
          </Link>
        )}
      </div>
      {!community.eligible && community.reason && (
        <p className={styles.note}>{t(`feed.ineligible.${community.reason}`)}</p>
      )}
      {feed.isError && (
        <p className={styles.note}>
          {t('home.community.loadError')}{' '}
          <Button size="sm" onClick={() => void feed.refetch()}>
            {t('common.retry')}
          </Button>
        </p>
      )}
      {feed.isSuccess && posts.length === 0 && (
        <>
          <p className={styles.note}>{t('home.community.empty')}</p>
          <LinkButton to="/member/feed/new" size="sm">
            {t('home.tiles.newPost')}
          </LinkButton>
        </>
      )}
      {posts.length > 0 && (
        <ul className={styles.posts}>
          {posts.map((p, i) => {
            const m = p.media[0];
            const alt = t('home.community.photo', { name: p.author.firstName });
            const when = formatRelative(p.createdAt, i18n.language);
            // Mood board: the newest post is a large card (author, time, wide photo, caption).
            if (i === 0 && m) {
              return (
                <li key={p.id}>
                  <Link to={`/member/feed/posts/${p.id}`} className={styles.featured}>
                    <span className={styles.featuredHead}>
                      <Avatar name={p.author.firstName} />
                      <span className={styles.postText}>
                        <strong>{p.author.firstName}</strong>
                        <span className={styles.sub}>{when}</span>
                      </span>
                    </span>
                    <img
                      className={styles.featuredImg}
                      src={m.variants.medium.url}
                      alt={alt}
                      width={m.variants.medium.width}
                      height={m.variants.medium.height}
                      loading="lazy"
                      decoding="async"
                      style={{ backgroundImage: `url(${blurhashToDataUrl(m.blurhash) ?? ''})` }}
                    />
                    {p.caption && (
                      <span className={styles.featuredCaption}>{p.caption.slice(0, 140)}</span>
                    )}
                  </Link>
                </li>
              );
            }
            return (
              <li key={p.id}>
                <Link to={`/member/feed/posts/${p.id}`} className={styles.post}>
                  {m && (
                    <img
                      className={styles.postThumb}
                      src={m.variants.thumb.url}
                      alt={alt}
                      width={56}
                      height={56}
                      loading="lazy"
                      decoding="async"
                      style={{ backgroundImage: `url(${blurhashToDataUrl(m.blurhash) ?? ''})` }}
                    />
                  )}
                  <span className={styles.postText}>
                    <strong>{p.author.firstName}</strong>
                    {p.caption && <span>{p.caption.slice(0, 80)}</span>}
                    <span className={styles.sub}>{when}</span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
