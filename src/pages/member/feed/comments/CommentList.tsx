import { useTranslation } from 'react-i18next';
import type { Comment } from '@contract';
import { Skeleton } from './CommentSkeleton';
import { CommentItem, type PendingComment } from './CommentItem';
import { useReplies } from './commentQueries';
import styles from './Comments.module.css';

export interface ReplyTarget {
  /** The ROOT comment id: the API rejects a reply to a reply with invalid_parent. */
  rootId: string;
  name: string;
}

interface Handlers {
  onReply: (target: ReplyTarget) => void;
  onRetry: (clientId: string) => void;
}

/** A pending comment shaped like a real one so one component draws both. */
const asComment = (p: PendingComment, postId: string, me: Comment['author']): Comment => ({
  id: `pending-${p.clientId}`,
  postId,
  parentId: p.parentId ?? null,
  author: me,
  body: p.body,
  createdAt: new Date().toISOString(),
  mine: true,
  canDelete: false,
  replyCount: 0,
});

function Replies({
  postId,
  root,
  pending,
  focusId,
  me,
  handlers,
}: {
  postId: string;
  root: Comment;
  pending: PendingComment[];
  focusId?: string | undefined;
  me: Comment['author'];
  handlers: Handlers;
}) {
  const { t } = useTranslation();
  const q = useReplies(postId, root.id, true);
  const replies = q.data?.pages.flatMap((p) => p.comments) ?? [];
  return (
    <ul
      className={styles.replies}
      aria-label={t('comments.repliesTo', { name: root.author.firstName })}
    >
      {q.isPending && (
        <li>
          <Skeleton rows={1} />
        </li>
      )}
      {q.isError && (
        <li>
          <button type="button" className={styles.link} onClick={() => void q.refetch()}>
            {t('comments.loadError')} {t('comments.retry')}
          </button>
        </li>
      )}
      {replies.map((c) => (
        <li key={c.id}>
          <CommentItem
            comment={c}
            focused={c.id === focusId}
            onReply={() => handlers.onReply({ rootId: root.id, name: c.author.firstName })}
          />
        </li>
      ))}
      {q.hasNextPage && (
        <li>
          <button
            type="button"
            className={styles.link}
            disabled={q.isFetchingNextPage}
            onClick={() => void q.fetchNextPage()}
          >
            {t('comments.loadMore')}
          </button>
        </li>
      )}
      {pending.map((p) => (
        <li key={p.clientId}>
          <CommentItem
            comment={asComment(p, postId, me)}
            pending={p.status}
            onRetry={() => handlers.onRetry(p.clientId)}
          />
        </li>
      ))}
    </ul>
  );
}

/** Top-level comments with one indent level of replies. */
export function CommentList({
  postId,
  comments,
  pending,
  expanded,
  onToggle,
  focusId,
  me,
  handlers,
}: {
  postId: string;
  comments: Comment[];
  pending: PendingComment[];
  expanded: ReadonlySet<string>;
  onToggle: (rootId: string) => void;
  focusId?: string | undefined;
  me: Comment['author'];
  handlers: Handlers;
}) {
  const { t } = useTranslation();
  return (
    <ul className={styles.list} aria-label={t('comments.list')}>
      {comments.map((c) => {
        const open = expanded.has(c.id);
        const mine = pending.filter((p) => p.parentId === c.id);
        return (
          <li key={c.id} className={styles.thread}>
            <CommentItem
              comment={c}
              focused={c.id === focusId}
              onReply={() => handlers.onReply({ rootId: c.id, name: c.author.firstName })}
            />
            {c.replyCount > 0 && (
              <button
                type="button"
                className={styles.link}
                aria-expanded={open}
                onClick={() => onToggle(c.id)}
              >
                {open
                  ? t('comments.hideReplies')
                  : t('comments.viewReplies', { count: c.replyCount })}
              </button>
            )}
            {(open || mine.length > 0) && (
              <Replies
                postId={postId}
                root={c}
                pending={mine}
                focusId={focusId}
                me={me}
                handlers={handlers}
              />
            )}
          </li>
        );
      })}
      {pending
        .filter((p) => !p.parentId)
        .map((p) => (
          <li key={p.clientId}>
            <CommentItem
              comment={asComment(p, postId, me)}
              pending={p.status}
              onRetry={() => handlers.onRetry(p.clientId)}
            />
          </li>
        ))}
    </ul>
  );
}
