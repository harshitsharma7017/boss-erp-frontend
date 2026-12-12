import { useTranslation } from 'react-i18next';
import { Heart, MessageCircle } from 'lucide-react';
import type { AdminPost } from '@contract';
import { Badge, Card, LinkButton } from '../../components/ui/ui';
import { formatRelative } from '../../lib/dates';
import { ContentStatusBadge } from './ContentStatusBadge';
import { ModerationActions } from './ModerationActions';
import styles from './Community.module.css';

/** One post in the staff list: thumb, author, channel, counts, status and actions. */
export function PostRow({ post }: { post: AdminPost }) {
  const { t, i18n } = useTranslation();
  const thumb = post.media[0]?.variants.thumb;
  const staff = post.author.role !== 'member';
  return (
    <Card as="li" alert={post.openReports > 0} className={styles.postRow}>
      {thumb ? (
        <img
          className={styles.thumb}
          src={thumb.url}
          width={64}
          height={64}
          alt={t('community.thumb')}
          loading="lazy"
          decoding="async"
        />
      ) : (
        <span className={styles.thumb} aria-hidden="true" />
      )}
      <div className={styles.postInfo}>
        <div className={styles.line}>
          <strong>{post.author.firstName}</strong>
          {staff && <Badge tone="dark">{t('moderation.content.staff')}</Badge>}
          <span className={styles.meta}>
            {post.channel.name} ·{' '}
            <time dateTime={post.createdAt}>{formatRelative(post.createdAt, i18n.language)}</time>
          </span>
        </div>
        {post.caption && <p className={styles.caption}>{post.caption}</p>}
        <div className={styles.line}>
          <span className={styles.meta}>
            <Heart size={12} aria-hidden="true" /> {t('community.likes', { count: post.likeCount })}
          </span>
          <span className={styles.meta}>
            <MessageCircle size={12} aria-hidden="true" />{' '}
            {t('community.commentsCount', { count: post.commentCount })}
          </span>
          {post.openReports > 0 && (
            <Badge tone="warning">{t('community.openReports', { count: post.openReports })}</Badge>
          )}
          <ContentStatusBadge status={post.status} />
        </div>
      </div>
      <div className={styles.actions}>
        <ModerationActions
          kind="posts"
          id={post.id}
          status={post.status}
          name={post.author.firstName}
        />
        <LinkButton
          size="sm"
          to={`/admin/community/posts/${post.id}`}
          aria-label={t('community.openFor', { name: post.author.firstName })}
        >
          {t('community.open')}
        </LinkButton>
      </div>
    </Card>
  );
}
