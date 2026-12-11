import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { MessageSquare } from 'lucide-react';
import type { AdminComment } from '@contract';
import { Avatar, Badge, Button, EmptyState } from '../../components/ui/ui';
import { formatRelative } from '../../lib/dates';
import { ContentStatusBadge } from './ContentStatusBadge';
import { ModerationActions } from './ModerationActions';
import { useAdminComments } from './communityQueries';
import styles from './Community.module.css';

/** Comments in every status. Top-level when `parentId` is empty; replies load on demand. */
export function AdminCommentList({ postId, parentId }: { postId: string; parentId?: string }) {
  const { t } = useTranslation();
  const query = useAdminComments(postId, parentId);
  const comments = query.data?.pages.flatMap((p) => p.comments) ?? [];
  return (
    <>
      {query.isPending && (
        <p role="status" className={styles.hint}>
          {t('app.loading')}
        </p>
      )}
      {query.isError && (
        <EmptyState icon={MessageSquare} title={t('community.loadError')}>
          <Button onClick={() => void query.refetch()}>{t('common.retry')}</Button>
        </EmptyState>
      )}
      {query.data && comments.length === 0 && !parentId && (
        <EmptyState icon={MessageSquare} title={t('community.noComments')} />
      )}
      {comments.length > 0 && (
        <ul
          className={styles.comments}
          aria-label={parentId ? t('community.replies') : t('community.comments')}
        >
          {comments.map((c) => (
            <CommentRow key={c.id} comment={c} postId={postId} />
          ))}
        </ul>
      )}
      {query.hasNextPage && (
        <Button onClick={() => void query.fetchNextPage()} disabled={query.isFetchingNextPage}>
          {t('community.loadMore')}
        </Button>
      )}
    </>
  );
}

function CommentRow({ comment: c, postId }: { comment: AdminComment; postId: string }) {
  const { t, i18n } = useTranslation();
  const [open, setOpen] = useState(false);
  const staff = c.author.role !== 'member';
  return (
    <li className={styles.comment}>
      <article aria-label={t('community.commentBy', { name: c.author.firstName })}>
        <div className={styles.commentHead}>
          <Avatar name={c.author.firstName} />
          <strong>{c.author.firstName}</strong>
          {staff && <Badge tone="dark">{t('moderation.content.staff')}</Badge>}
          <time dateTime={c.createdAt} className={styles.meta}>
            {formatRelative(c.createdAt, i18n.language)}
          </time>
          <ContentStatusBadge status={c.status} />
          {c.openReports > 0 && (
            <Badge tone="warning">{t('community.openReports', { count: c.openReports })}</Badge>
          )}
        </div>
        <p className={styles.commentBody}>{c.body}</p>
        <div className={styles.actions}>
          <ModerationActions
            kind="comments"
            id={c.id}
            status={c.status}
            name={c.author.firstName}
          />
          {c.replyCount > 0 && !c.parentId && (
            <Button size="sm" aria-expanded={open} onClick={() => setOpen((v) => !v)}>
              {open
                ? t('comments.hideReplies')
                : t('comments.viewReplies', { count: c.replyCount })}
            </Button>
          )}
        </div>
        {open && (
          <div className={styles.replies}>
            <AdminCommentList postId={postId} parentId={c.id} />
          </div>
        )}
      </article>
    </li>
  );
}
