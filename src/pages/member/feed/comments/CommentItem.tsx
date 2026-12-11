import { useTranslation } from 'react-i18next';
import type { Comment } from '@contract';
import { Avatar, Badge } from '../../../../components/ui/ui';
import { formatRelative } from '../../../../lib/dates';
import { CommentMenu } from './CommentMenu';
import styles from './Comments.module.css';

/** A comment still being sent, or one that failed. Lives in the sheet, not in the cache. */
export interface PendingComment {
  clientId: string;
  body: string;
  /** Root comment id when this is a reply. */
  parentId?: string;
  status: 'sending' | 'failed';
}

export function CommentItem({
  comment,
  pending,
  focused,
  onReply,
  onRetry,
}: {
  comment: Comment;
  pending?: PendingComment['status'];
  focused?: boolean;
  onReply?: () => void;
  onRetry?: () => void;
}) {
  const { t, i18n } = useTranslation();
  const name = comment.author.firstName;
  const cls = [styles.item, focused && styles.itemFocus, pending && styles.itemPending]
    .filter(Boolean)
    .join(' ');
  return (
    <article
      className={cls}
      aria-label={t('comments.itemBy', { name })}
      data-comment-id={comment.id}
      {...(focused ? { 'aria-current': 'true' as const } : {})}
    >
      <Avatar name={name} />
      <div className={styles.main}>
        <div className={styles.head}>
          <span className={styles.name}>{name}</span>
          {comment.author.role !== 'member' && <Badge tone="dark">{t('comments.staff')}</Badge>}
          <time className={styles.time} dateTime={comment.createdAt}>
            {formatRelative(comment.createdAt, i18n.language)}
          </time>
        </div>
        <p className={styles.text}>{comment.body}</p>
        {pending === 'sending' && <span className={styles.status}>{t('comments.sending')}</span>}
        {pending === 'failed' && (
          <span className={`${styles.row} ${styles.failed}`}>
            {t('comments.notSent')}
            <button type="button" className={styles.link} onClick={onRetry}>
              {t('comments.retry')}
            </button>
          </span>
        )}
        {!pending && onReply && (
          <div className={styles.row}>
            <button
              type="button"
              className={styles.link}
              aria-label={t('comments.replyTo', { name })}
              onClick={onReply}
            >
              {t('comments.reply')}
            </button>
          </div>
        )}
      </div>
      {!pending && <CommentMenu comment={comment} />}
    </article>
  );
}
