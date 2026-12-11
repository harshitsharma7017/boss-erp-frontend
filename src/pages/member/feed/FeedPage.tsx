import { Suspense, lazy, useCallback, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Bookmark, ImageOff, MessageSquare, Plus, RefreshCw } from 'lucide-react';
import { Page } from '../../../components/ui/Page';
import { Card, EmptyState, IconButton, LinkButton } from '../../../components/ui/ui';
import { LoadError } from '../buddy/QueryState';
import { ChannelChips } from './ChannelChips';
import { FeedEligibilityNotice } from './FeedEligibilityNotice';
import { UploadStatusBar } from './UploadStatusBar';
import { FeedScroller } from './FeedScroller';
import { channelLabel } from './feedLabels';
import { StoriesRow } from './StoriesRow';
import { useFeed, useFeedMe, useStories } from './feedQueries';

const StoryViewer = lazy(() => import('./StoryViewer'));
const CommentsSheet = lazy(() => import('./comments/CommentsSheet'));
import styles from './Feed.module.css';

function PostSkeleton() {
  const { t } = useTranslation();
  return (
    <div className={styles.skeleton} role="status" aria-label={t('feed.loading')}>
      <span className={styles.skelHead} />
      <span className={styles.skelMedia} />
      <span className={styles.skelLine} />
    </div>
  );
}

/** M8: the Community feed. Eligibility, channel chips, tag filter, and the snap scroller. */
export function FeedPage() {
  const { t } = useTranslation();
  const [params, setParams] = useSearchParams();
  const channel = params.get('channel') ?? undefined;
  const tag = params.get('tag') ?? undefined;
  const storyAuthor = params.get('story') ?? undefined;
  const commentsPost = params.get('comments') ?? undefined;
  // Once opened, the sheet stays mounted (closed) so focus returns to the Comments button.
  const [lastComments, setLastComments] = useState<string>();
  if (commentsPost && commentsPost !== lastComments) setLastComments(commentsPost);
  const closeComments = () => {
    const p = new URLSearchParams(params);
    p.delete('comments');
    p.delete('focus');
    setParams(p, { replace: true });
  };
  const me = useFeedMe();
  const eligible = me.data?.eligibility.ok === true;
  const feed = useFeed({ ...(channel ? { channel } : {}), ...(tag ? { tag } : {}) }, eligible);
  const posts = useMemo(() => feed.data?.pages.flatMap((p) => p.posts) ?? [], [feed.data]);
  const { hasNextPage, isFetchingNextPage, fetchNextPage } = feed;
  const loadMore = useCallback(() => void fetchNextPage(), [fetchNextPage]);

  const stories = useStories(eligible);
  const setStory = (authorId?: string) => {
    const p = new URLSearchParams(params);
    if (authorId) p.set('story', authorId);
    else p.delete('story');
    setParams(p);
  };

  const setFilter = (next: { channel?: string | undefined; tag?: string | undefined }) => {
    const p = new URLSearchParams();
    if (next.channel) p.set('channel', next.channel);
    if (next.tag) p.set('tag', next.tag);
    setParams(p);
  };
  const channels = me.data?.channels ?? [];
  const activeChannel = channels.find((c) => c.slug === channel);

  return (
    <Page
      icon={MessageSquare}
      title={t('feed.title')}
      subtitle={t('feed.subtitle')}
      actions={
        eligible && (
          <>
            <IconButton
              icon={RefreshCw}
              label={t('feed.refresh')}
              onClick={() => void feed.refetch()}
            />
            <LinkButton to="/member/saved" icon={Bookmark} compact size="sm">
              {t('feed.saved')}
            </LinkButton>
            <LinkButton to="/member/feed/new" icon={Plus} variant="primary" size="sm">
              {t('feed.post')}
            </LinkButton>
          </>
        )
      }
    >
      <div className={styles.page}>
        {me.isPending && <PostSkeleton />}
        {me.isError && (
          <LoadError onRetry={() => void me.refetch()} message={t('feed.loadError')} />
        )}
        {me.data && !me.data.eligibility.ok && me.data.eligibility.reason && (
          <FeedEligibilityNotice reason={me.data.eligibility.reason} />
        )}
        {eligible && (
          <>
            <UploadStatusBar />
            <ChannelChips
              channels={channels}
              value={channel}
              onChange={(c) => setFilter({ channel: c, tag })}
              tag={tag}
              onClearTag={() => setFilter({ channel })}
            />
            {feed.isPending && <PostSkeleton />}
            {feed.isError && (
              <LoadError onRetry={() => void feed.refetch()} message={t('feed.loadError')} />
            )}
            {feed.data && posts.length === 0 && (
              <Card>
                <EmptyState
                  icon={ImageOff}
                  title={
                    tag
                      ? t('feed.empty.filteredTag', { tag })
                      : activeChannel
                        ? t('feed.empty.filtered', { channel: channelLabel(t, activeChannel) })
                        : t('feed.empty.title')
                  }
                >
                  {!tag && !activeChannel && t('feed.empty.body')}
                </EmptyState>
              </Card>
            )}
            {posts.length > 0 && (
              <FeedScroller
                posts={posts}
                hasNext={!!hasNextPage}
                loadingMore={isFetchingNextPage}
                onLoadMore={loadMore}
                topSlot={<StoriesRow onOpen={setStory} />}
              />
            )}
            {lastComments && (
              <Suspense fallback={null}>
                <CommentsSheet
                  postId={lastComments}
                  open={!!commentsPost}
                  onClose={closeComments}
                  focusId={params.get('focus') ?? undefined}
                />
              </Suspense>
            )}
            {storyAuthor && stories.data && stories.data.groups.length > 0 && (
              <Suspense fallback={null}>
                <StoryViewer
                  groups={stories.data.groups}
                  authorId={storyAuthor}
                  onClose={() => setStory()}
                />
              </Suspense>
            )}
          </>
        )}
      </div>
    </Page>
  );
}
