import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from 'react';
import { useTranslation } from 'react-i18next';
import { useQueryClient } from '@tanstack/react-query';
import { Pause, Play, Trash2, X } from 'lucide-react';
import type { StoryGroup } from '@contract';
import { Avatar, IconButton } from '../../../components/ui/ui';
import { formatRelative } from '../../../lib/dates';
import { useMediaQuery } from '../../../lib/useMediaQuery';
import { StoryMenu } from './StoryMenu';
import { useDeleteStory, useStoriesSeen, STORIES_KEY } from './feedQueries';
import styles from './Stories.module.css';

export const STORY_MS = 5000;
const HOLD_MS = 200;
const SEEN_FLUSH_MS = 2000;

/**
 * Full-screen story viewer (a modal dialog: focus is trapped and returns to the bubble on close).
 * Tap the left 30% for the previous story, the rest for the next; hold to pause; there is also a
 * Pause button. Keys: left, right, space, Escape. Under reduced motion it never advances by itself.
 */
export default function StoryViewer({
  groups: latestGroups,
  authorId,
  onClose,
}: {
  groups: StoryGroup[];
  authorId: string;
  onClose: () => void;
}) {
  const { t, i18n } = useTranslation();
  const reduced = useMediaQuery('(prefers-reduced-motion: reduce)');
  const dialog = useRef<HTMLDialogElement>(null);
  const del = useDeleteStory();
  // Frozen while open: `pos` is an index, and a refetch reorders the groups (unseen first).
  const [groups] = useState(latestGroups);
  const startGroup = Math.max(
    0,
    groups.findIndex((g) => g.author.id === authorId),
  );
  // Open at the first story not yet seen (the first one when all are seen).
  const [pos, setPos] = useState(() => {
    const first = groups[startGroup]?.stories.findIndex((s) => !s.seen) ?? -1;
    return { g: startGroup, s: Math.max(0, first) };
  });
  const [userPaused, setUserPaused] = useState(false);
  const [holding, setHolding] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const group = groups[pos.g];
  const story = group?.stories[pos.s];
  const qc = useQueryClient();
  const markSeen = useStoriesSeen();
  const queued = useRef<string[]>([]);
  const queuedOnce = useRef(new Set<string>());
  const paused = userPaused || holding || reduced || menuOpen;

  useEffect(() => {
    const d = dialog.current;
    if (d && !d.open) d.showModal();
    return () => {
      if (d?.open) d.close();
    };
  }, []);

  // Each story id is queued once, sent every 2 s, and flushed when the viewer closes.
  const storyId = story?.id;
  const alreadySeen = story?.seen;
  useEffect(() => {
    if (!storyId || alreadySeen || queuedOnce.current.has(storyId)) return;
    queuedOnce.current.add(storyId);
    queued.current.push(storyId);
  }, [storyId, alreadySeen]);
  useEffect(() => {
    const pendingIds = queued.current;
    const once = queuedOnce.current;
    const flush = () => {
      if (pendingIds.length > 0) void markSeen(pendingIds.splice(0));
    };
    const timer = setInterval(flush, SEEN_FLUSH_MS);
    return () => {
      clearInterval(timer);
      const ids = pendingIds.splice(0);
      // Reorder the row (unseen first) only once the viewer is gone.
      void (ids.length > 0 ? markSeen(ids) : Promise.resolve()).finally(() => {
        if (once.size > 0) void qc.invalidateQueries({ queryKey: STORIES_KEY });
      });
    };
  }, [markSeen, qc]);

  const next = useCallback(() => {
    setPos((p) => {
      const g = groups[p.g];
      if (g && p.s + 1 < g.stories.length) return { g: p.g, s: p.s + 1 };
      if (p.g + 1 < groups.length) return { g: p.g + 1, s: 0 };
      queueMicrotask(onClose);
      return p;
    });
  }, [groups, onClose]);
  const prev = useCallback(() => {
    setPos((p) => {
      if (p.s > 0) return { g: p.g, s: p.s - 1 };
      if (p.g > 0) return { g: p.g - 1, s: 0 };
      return p;
    });
  }, []);

  // 5 s per story. The remaining time survives pauses.
  const remaining = useRef(STORY_MS);
  const startedAt = useRef(0);
  useEffect(() => {
    remaining.current = STORY_MS;
  }, [pos.g, pos.s]);
  useEffect(() => {
    if (paused || !story) return;
    startedAt.current = Date.now();
    const timer = setTimeout(next, remaining.current);
    return () => {
      clearTimeout(timer);
      remaining.current = Math.max(0, remaining.current - (Date.now() - startedAt.current));
    };
  }, [paused, story, pos.g, pos.s, next]);

  const holdTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const wasHold = useRef(false);
  const down = () => {
    wasHold.current = false;
    holdTimer.current = setTimeout(() => {
      wasHold.current = true;
      setHolding(true);
    }, HOLD_MS);
  };
  const up = (e: PointerEvent<HTMLDivElement>) => {
    clearTimeout(holdTimer.current);
    setHolding(false);
    if (wasHold.current) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    if (rect.width > 0 && x < rect.width * 0.3) prev();
    else next();
  };

  function onKeyDown(e: KeyboardEvent<HTMLDialogElement>) {
    if (e.key === 'ArrowRight') next();
    else if (e.key === 'ArrowLeft') prev();
    else if (e.key === ' ' && !(e.target instanceof HTMLButtonElement)) {
      e.preventDefault();
      setUserPaused((p) => !p);
    } else return;
    e.stopPropagation();
  }

  if (!group || !story) return null;
  return (
    <dialog
      ref={dialog}
      className={styles.viewer}
      aria-label={t('feed.stories.viewer', { name: group.author.firstName })}
      // `close` fires late: after StrictMode's close and reopen the dialog is open again. It is also
      // open when the event came from the StoryMenu sheet inside it (React bubbles close and cancel).
      onClose={(e) => !e.currentTarget.open && onClose()}
      onCancel={(e) => {
        if (e.target !== e.currentTarget) return;
        e.preventDefault();
        onClose();
      }}
      onKeyDown={onKeyDown}
    >
      <div
        className={styles.bars}
        role="group"
        aria-label={t('feed.stories.progress', { n: pos.s + 1, total: group.stories.length })}
      >
        {group.stories.map((s, i) => (
          <span key={s.id} className={styles.seg} aria-hidden="true">
            <span
              className={
                i < pos.s
                  ? styles.segDone
                  : i === pos.s
                    ? reduced
                      ? styles.segDone
                      : styles.segLive
                    : styles.segTodo
              }
              style={
                i === pos.s && !reduced
                  ? { animationPlayState: paused ? 'paused' : 'running' }
                  : undefined
              }
              key={i === pos.s ? `${story.id}-live` : s.id}
            />
          </span>
        ))}
      </div>
      <header className={styles.vhead}>
        <Avatar name={group.author.firstName} />
        <span className={styles.vname}>
          {group.isChallenge ? t('feed.stories.challenge') : group.author.firstName}
          <time className={styles.vtime} dateTime={story.createdAt}>
            {formatRelative(story.createdAt, i18n.language)}
          </time>
        </span>
        {story.mine && (
          <IconButton
            icon={Trash2}
            label={t('feed.stories.delete')}
            onClick={() => del.mutate(story.id, { onSuccess: next })}
          />
        )}
        {!story.mine && !group.isChallenge && group.author.role === 'member' && (
          <StoryMenu
            storyId={story.id}
            author={group.author}
            onOpenChange={setMenuOpen}
            onGone={onClose}
          />
        )}
        <IconButton
          icon={paused && userPaused ? Play : Pause}
          label={userPaused ? t('feed.stories.play') : t('feed.stories.pause')}
          aria-pressed={userPaused}
          onClick={() => setUserPaused((p) => !p)}
        />
        <IconButton icon={X} label={t('feed.stories.close')} onClick={onClose} autoFocus />
      </header>
      {/* The tap zones are a pointer shortcut; the Previous/Next buttons below are the keyboard route. */}
      <div
        className={styles.stage}
        onPointerDown={down}
        onPointerUp={up}
        onPointerCancel={() => {
          clearTimeout(holdTimer.current);
          setHolding(false);
        }}
        data-testid="story-stage"
      >
        <img
          key={story.id}
          src={story.media.variants.full.url}
          srcSet={`${story.media.variants.medium.url} ${story.media.variants.medium.width}w, ${story.media.variants.full.url} ${story.media.variants.full.width}w`}
          sizes="100vw"
          width={story.media.width}
          height={story.media.height}
          alt={story.caption || t('feed.photoBy', { name: group.author.firstName })}
          draggable={false}
        />
      </div>
      {story.caption && <p className={styles.vcaption}>{story.caption}</p>}
      <div className={styles.vnav}>
        <button type="button" className={styles.navBtn} onClick={prev}>
          {t('feed.stories.prev')}
        </button>
        <button type="button" className={styles.navBtn} onClick={next}>
          {t('feed.stories.next')}
        </button>
      </div>
    </dialog>
  );
}
