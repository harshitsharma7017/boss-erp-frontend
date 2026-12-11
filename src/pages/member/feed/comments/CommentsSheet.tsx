import { useEffect, useMemo, useRef, useState } from 'react';
import { ImageOff, MessageCircle } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { ApiError } from '../../../../lib/api';
import { useOnline } from '../../../../lib/useOnline';
import { Sheet } from '../../../../components/Sheet';
import { Button, EmptyState } from '../../../../components/ui/ui';
import { usePost } from '../feedQueries';
import { CommentComposer } from './CommentComposer';
import { CommentList, type ReplyTarget } from './CommentList';
import type { PendingComment } from './CommentItem';
import { Skeleton } from './CommentSkeleton';
import { useAddComment, useComments } from './commentQueries';
import styles from './Comments.module.css';

/** Keeps the composer above the on-screen keyboard where interactive-widget is not honoured (iOS). */
function useKeyboardInset(active: boolean) {
  useEffect(() => {
    const vv = window.visualViewport;
    if (!active || !vv) return;
    const root = document.documentElement;
    const update = () =>
      root.style.setProperty(
        '--kb-inset',
        `${Math.max(0, window.innerHeight - vv.height - vv.offsetTop)}px`,
      );
    update();
    vv.addEventListener('resize', update);
    return () => {
      vv.removeEventListener('resize', update);
      root.style.removeProperty('--kb-inset');
    };
  }, [active]);
}

/** A rejected comment is not retried: the member edits it. Anything else (network, 5xx) can retry. */
const isRejection = (e: unknown): e is ApiError =>
  e instanceof ApiError && e.status >= 400 && e.status < 500 && e.status !== 408;

function CommentsBody({ postId, focusId }: { postId: string; focusId?: string | undefined }) {
  const { t } = useTranslation();
  const online = useOnline();
  const comments = useComments(postId);
  const add = useAddComment(postId);
  const [text, setText] = useState('');
  const [replyTo, setReplyTo] = useState<ReplyTarget | null>(null);
  const [pending, setPending] = useState<PendingComment[]>([]);
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(new Set());
  const [error, setError] = useState<string | null>(null);
  const [announce, setAnnounce] = useState('');
  const [gone, setGone] = useState(false);
  const input = useRef<HTMLTextAreaElement | null>(null);
  const scroller = useRef<HTMLDivElement | null>(null);

  const list = useMemo(
    () => comments.data?.pages.flatMap((p) => p.comments) ?? [],
    [comments.data],
  );
  const missing = comments.error instanceof ApiError && comments.error.status === 404;
  const me = { id: '', firstName: t('feed.stories.you'), role: 'member' as const };

  // A notification deep link scrolls to the comment when it is on a loaded page.
  useEffect(() => {
    if (!focusId) return;
    scroller.current
      ?.querySelector(`[data-comment-id="${CSS.escape(focusId)}"]`)
      ?.scrollIntoView({ block: 'center' });
  }, [focusId, list.length]);

  const expand = (id: string) => setExpanded((s) => new Set(s).add(id));
  const toggle = (id: string) =>
    setExpanded((s) => {
      const next = new Set(s);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  const send = (p: PendingComment) => {
    setError(null);
    setPending((l) =>
      l.some((x) => x.clientId === p.clientId)
        ? l.map((x) => (x.clientId === p.clientId ? { ...x, status: 'sending' } : x))
        : [...l, p],
    );
    const drop = () => setPending((l) => l.filter((x) => x.clientId !== p.clientId));
    add
      .mutateAsync({
        clientId: p.clientId,
        body: p.body,
        ...(p.parentId ? { parentId: p.parentId } : {}),
      })
      .then(() => {
        drop();
        setAnnounce(t('comments.posted'));
      })
      .catch((e: unknown) => {
        if (isRejection(e)) {
          drop();
          if (e.code === 'post_not_found') return setGone(true);
          // Give the text back so it can be edited.
          setText((cur) => (cur.trim() ? cur : p.body));
          if (p.parentId && e.code !== 'comment_not_found') {
            setReplyTo((cur) => cur ?? { rootId: p.parentId!, name: '' });
          }
          setError(
            t(`comments.errors.${e.code ?? 'generic'}`, {
              defaultValue: t('comments.errors.generic'),
            }),
          );
        } else {
          setPending((l) =>
            l.map((x) => (x.clientId === p.clientId ? { ...x, status: 'failed' } : x)),
          );
        }
      });
  };

  const submit = () => {
    const body = text.trim();
    if (!body) return;
    const p: PendingComment = {
      clientId: crypto.randomUUID(),
      body,
      status: 'sending',
      ...(replyTo ? { parentId: replyTo.rootId } : {}),
    };
    setText('');
    if (replyTo) expand(replyTo.rootId);
    setReplyTo(null);
    send(p);
  };

  const retry = (clientId: string) => {
    const p = pending.find((x) => x.clientId === clientId);
    if (p) send(p); // same clientId: the server de-duplicates a replay
  };

  const handlers = {
    onReply: (target: ReplyTarget) => {
      setReplyTo(target);
      input.current?.focus();
    },
    onRetry: retry,
  };

  if (gone || missing) {
    return (
      <div className={styles.body}>
        <EmptyState icon={ImageOff} title={t('comments.gone')} />
      </div>
    );
  }

  return (
    <>
      <div className={styles.body} ref={scroller}>
        {comments.isPending && <Skeleton />}
        {comments.isError && (
          <EmptyState icon={MessageCircle} title={t('comments.loadError')}>
            <Button onClick={() => void comments.refetch()}>{t('common.retry')}</Button>
          </EmptyState>
        )}
        {comments.data && list.length === 0 && pending.length === 0 && (
          <EmptyState icon={MessageCircle} title={t('comments.empty')} />
        )}
        {comments.data && (list.length > 0 || pending.length > 0) && (
          <CommentList
            postId={postId}
            comments={list}
            pending={pending}
            expanded={expanded}
            onToggle={toggle}
            focusId={focusId}
            me={me}
            handlers={handlers}
          />
        )}
        {comments.hasNextPage && (
          <Button
            className={styles.more}
            disabled={comments.isFetchingNextPage}
            onClick={() => void comments.fetchNextPage()}
          >
            {t('comments.loadMore')}
          </Button>
        )}
      </div>
      <CommentComposer
        value={text}
        onChange={setText}
        onSend={submit}
        replyTo={replyTo}
        onCancelReply={() => setReplyTo(null)}
        error={error}
        offline={!online}
        inputRef={input}
      />
      <p role="status" className="sr-only">
        {announce}
      </p>
    </>
  );
}

/** M10: the comments sheet. Stays mounted once opened so closing returns focus to the opener. */
export default function CommentsSheet({
  postId,
  open,
  onClose,
  focusId,
}: {
  postId: string;
  open: boolean;
  onClose: () => void;
  focusId?: string | undefined;
}) {
  const { t } = useTranslation();
  const post = usePost(postId, open);
  useKeyboardInset(open);
  const count = post.data?.post.commentCount;
  return (
    <Sheet
      open={open}
      onClose={() => open && onClose()}
      title={count === undefined ? t('comments.title') : `${t('comments.title')} · ${count}`}
      tall
      focusTitle
    >
      <CommentsBody postId={postId} focusId={focusId} />
    </Sheet>
  );
}
