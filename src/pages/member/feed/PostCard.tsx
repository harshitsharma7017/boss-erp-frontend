import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';
import { Bookmark, Heart, MessageCircle, Share2 } from 'lucide-react';
import type { Post } from '@contract';
import { Avatar, Badge } from '../../../components/ui/ui';
import { formatRelative } from '../../../lib/dates';
import { CaptionText } from './CaptionText';
import { HeartBurst } from './HeartBurst';
import { PostMedia } from './PostMedia';
import { PostMenu } from './PostMenu';
import { useLike, useSave } from './feedQueries';
import { useDoubleTap } from './useDoubleTap';
import styles from './Feed.module.css';

/** One post: header, photo (double-tap toggles the like), actions, caption. */
export function PostCard({
  post,
  position,
  priority,
  snap,
  holdPhoto,
  onPhotoSettled,
  onDeleted,
}: {
  post: Post;
  /** 1-based position and set size for the WAI-ARIA feed pattern. */
  position?: { index: number; total: number };
  priority?: boolean;
  /** Fill a full-height snap page. Off on the post detail page. */
  snap?: boolean;
  holdPhoto?: boolean;
  onPhotoSettled?: () => void;
  onDeleted?: () => void;
}) {
  const { t, i18n } = useTranslation();
  const like = useLike();
  const save = useSave();
  const [params, setParams] = useSearchParams();
  const [burst, setBurst] = useState(0);
  const [notice, setNotice] = useState('');
  const name = post.author.firstName;
  const photo = post.media[0];
  const alt = post.caption.trim() ? post.caption.trim().slice(0, 140) : t('feed.photoBy', { name });

  const toggleLike = () => like.mutate({ id: post.id, liked: !post.likedByMe });
  const onTap = useDoubleTap(() => {
    setBurst((n) => n + 1);
    toggleLike();
  });

  async function share() {
    const url = `${window.location.origin}/member/feed/posts/${post.id}`;
    if (typeof navigator.share === 'function') {
      try {
        await navigator.share({ url, title: t('feed.postBy', { name }) });
      } catch {
        /* the member closed the share sheet */
      }
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      setNotice(t('feed.linkCopied'));
    } catch {
      setNotice(url);
    }
  }

  return (
    <article
      className={snap ? `${styles.card} ${styles.cardSnap}` : styles.card}
      aria-label={t('feed.postBy', { name })}
      {...(position ? { 'aria-posinset': position.index, 'aria-setsize': position.total } : {})}
    >
      <header className={styles.cardHead}>
        <Avatar name={name} />
        <div className={styles.who}>
          <span className={styles.name}>
            {name}
            {post.author.role !== 'member' && (
              <Badge tone="dark" className={styles.staff}>
                {t('feed.staff')}
              </Badge>
            )}
          </span>
          <span className={styles.time}>
            <time dateTime={post.createdAt}>{formatRelative(post.createdAt, i18n.language)}</time>
          </span>
        </div>
        <PostMenu post={post} {...(onDeleted ? { onDeleted } : {})} />
      </header>

      {photo && (
        <div className={snap ? styles.mediaSlot : styles.mediaSlotFlow}>
          {/* The like button is the keyboard route; the tap target is for pointers only. */}
          <div className={styles.tapZone} onClick={onTap} data-testid="media-tap">
            <PostMedia
              media={photo}
              alt={alt}
              fill={!!snap}
              {...(priority ? { priority } : {})}
              {...(holdPhoto ? { hold: true } : {})}
              {...(onPhotoSettled ? { onSettled: onPhotoSettled } : {})}
            />
            <HeartBurst burstKey={burst} />
          </div>
        </div>
      )}

      <div className={styles.actions}>
        <button
          type="button"
          className={styles.actionBtn}
          aria-pressed={post.likedByMe}
          aria-label={post.likedByMe ? t('feed.unlike') : t('feed.like')}
          onClick={toggleLike}
        >
          <Heart
            size={20}
            aria-hidden="true"
            fill={post.likedByMe ? 'currentColor' : 'none'}
            className={post.likedByMe ? styles.liked : undefined}
          />
        </button>
        <span className={styles.count} aria-live="polite">
          {t('feed.likes', { count: post.likeCount })}
        </span>
        <button
          type="button"
          className={styles.actionBtn}
          aria-label={t('feed.commentsAria', { count: post.commentCount })}
          onClick={() => {
            const p = new URLSearchParams(params);
            p.set('comments', post.id);
            setParams(p);
          }}
        >
          <MessageCircle size={20} aria-hidden="true" />
        </button>
        <span className={styles.count}>{post.commentCount}</span>
        <span className={styles.spacer} />
        <button
          type="button"
          className={styles.actionBtn}
          aria-pressed={post.savedByMe}
          aria-label={post.savedByMe ? t('feed.unsave') : t('feed.save')}
          onClick={() => save.mutate({ id: post.id, saved: !post.savedByMe })}
        >
          <Bookmark size={20} aria-hidden="true" fill={post.savedByMe ? 'currentColor' : 'none'} />
        </button>
        <button
          type="button"
          className={styles.actionBtn}
          aria-label={typeof navigator.share === 'function' ? t('feed.share') : t('feed.copyLink')}
          onClick={() => void share()}
        >
          <Share2 size={20} aria-hidden="true" />
        </button>
      </div>
      {notice && (
        <p role="status" className={styles.notice}>
          {notice}
        </p>
      )}
      <CaptionText caption={post.caption} />
    </article>
  );
}
