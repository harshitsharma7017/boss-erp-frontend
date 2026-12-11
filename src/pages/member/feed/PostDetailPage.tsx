import { useNavigate, useParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, ImageOff, MessageSquare } from 'lucide-react';
import { ApiError } from '../../../lib/api';
import { Page } from '../../../components/ui/Page';
import { Card, EmptyState, LinkButton } from '../../../components/ui/ui';
import { LoadError } from '../buddy/QueryState';
import { PostCard } from './PostCard';
import { usePost } from './feedQueries';
import styles from './Feed.module.css';

/** M9b: one post, the target of Saved and of shared links. Missing, removed and blocked all look the same. */
export function PostDetailPage() {
  const { t } = useTranslation();
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const q = usePost(id);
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
      </div>
    </Page>
  );
}
