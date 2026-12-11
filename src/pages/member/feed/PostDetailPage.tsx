import { Suspense, lazy, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, ImageOff, MessageSquare } from 'lucide-react';
import { ApiError } from '../../../lib/api';
import { Page } from '../../../components/ui/Page';
import { Card, EmptyState, LinkButton } from '../../../components/ui/ui';
import { LoadError } from '../buddy/QueryState';
import { PostCard } from './PostCard';
import { usePost } from './feedQueries';
import styles from './Feed.module.css';

const CommentsSheet = lazy(() => import('./comments/CommentsSheet'));

/** M9b: one post, the target of Saved and of shared links. Missing, removed and blocked all look the same. */
export function PostDetailPage() {
  const { t } = useTranslation();
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const q = usePost(id);
  const [params, setParams] = useSearchParams();
  const commentsOpen = !!params.get('comments');
  const [everOpened, setEverOpened] = useState(commentsOpen);
  if (commentsOpen && !everOpened) setEverOpened(true);
  const closeComments = () => {
    const p = new URLSearchParams(params);
    p.delete('comments');
    p.delete('focus');
    setParams(p, { replace: true });
  };
  const gone = q.error instanceof ApiError && q.error.status === 404;
  const ineligible = q.error instanceof ApiError && q.error.code === 'feed_not_eligible';
  return (
    <Page icon={MessageSquare} title={t('feed.title')} subtitle={t('feed.subtitle')}>
      <div className={styles.detail}>
        <LinkButton to="/member/feed" icon={ArrowLeft} size="sm">
          {t('feed.back')}
        </LinkButton>
        {q.isPending && (
          <div className={styles.skeleton} role="status" aria-label={t('feed.loading')} />
        )}
        {q.isError && gone && (
          <Card>
            <EmptyState icon={ImageOff} title={t('feed.notFound')} />
          </Card>
        )}
        {q.isError && ineligible && (
          <Card>
            <EmptyState icon={ImageOff} title={t('feed.errors.feed_not_eligible')} />
          </Card>
        )}
        {q.isError && !gone && !ineligible && (
          <LoadError onRetry={() => void q.refetch()} message={t('feed.loadError')} />
        )}
        {q.data && (
          <PostCard post={q.data.post} priority onDeleted={() => void navigate('/member/feed')} />
        )}
        {q.data && everOpened && (
          <Suspense fallback={null}>
            <CommentsSheet
              postId={id}
              open={commentsOpen}
              onClose={closeComments}
              focusId={params.get('focus') ?? undefined}
            />
          </Suspense>
        )}
      </div>
    </Page>
  );
}
