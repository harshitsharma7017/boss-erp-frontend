import { useState } from 'react';
import { useParams } from 'react-router';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, MessagesSquare } from 'lucide-react';
import { Page } from '../../components/ui/Page';
import { Badge, Button, Card, EmptyState, LinkButton } from '../../components/ui/ui';
import { PostMedia } from '../../pages/member/feed/PostMedia';
import { ApiError } from '../../lib/api';
import { formatDate, formatRelative, todayIst } from '../../lib/dates';
import { AdminCommentList } from './AdminCommentList';
import { ConfirmSheet } from './ConfirmSheet';
import { ContentStatusBadge } from './ContentStatusBadge';
import { ModerationActions } from './ModerationActions';
import { useAdminPost, useFeedRestriction } from './communityQueries';
import styles from './Community.module.css';

/** `/admin/community/posts/:id`: the post at full width, its comments in every status, and its author. */
export function AdminPostDetail() {
  const { t, i18n } = useTranslation();
  const { id = '' } = useParams();
  const query = useAdminPost(id);
  const restriction = useFeedRestriction();
  const [pausing, setPausing] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const post = query.data?.post;
  const back = (
    <LinkButton to="/admin/community" icon={ArrowLeft} size="sm">
      {t('community.backToList')}
    </LinkButton>
  );
  const notFound = query.error instanceof ApiError && query.error.status === 404;

  return (
    <Page icon={MessagesSquare} title={t('community.title')} subtitle={t('community.subtitle')}>
      {back}
      {query.isPending && (
        <p role="status" className={styles.hint}>
          {t('app.loading')}
        </p>
      )}
      {query.isError && (
        <Card>
          <EmptyState
            icon={MessagesSquare}
            title={t(notFound ? 'community.notFound' : 'community.loadError')}
          >
            {!notFound && <Button onClick={() => void query.refetch()}>{t('common.retry')}</Button>}
          </EmptyState>
        </Card>
      )}
      {post && (
        <div className={styles.detail}>
          {post.status !== 'published' && (
            <p role="status" className={styles.banner}>
              {t(`community.postBanner.${post.status}`)}
            </p>
          )}
          <Card className={styles.postBox}>
            <div className={styles.line}>
              <strong>{post.author.firstName}</strong>
              {post.author.role !== 'member' && (
                <Badge tone="dark">{t('moderation.content.staff')}</Badge>
              )}
              <span className={styles.meta}>
                {post.channel.name} ·{' '}
                <time dateTime={post.createdAt}>
                  {formatRelative(post.createdAt, i18n.language)}
                </time>
              </span>
              <ContentStatusBadge status={post.status} />
              {post.openReports > 0 && (
                <Badge tone="warning">
                  {t('community.openReports', { count: post.openReports })}
                </Badge>
              )}
            </div>
            {post.media.map((m) => (
              <div key={m.id} className={styles.media}>
                <PostMedia media={m} alt={t('community.thumb')} />
              </div>
            ))}
            {post.caption && <p className={styles.captionFull}>{post.caption}</p>}
            <div className={styles.actions}>
              <ModerationActions
                kind="posts"
                id={post.id}
                status={post.status}
                name={post.author.firstName}
              />
            </div>
          </Card>

          {post.author.role === 'member' && (
            <Card as="section" aria-label={t('community.authorBox')} className={styles.postBox}>
              <h2 className={styles.h2}>{post.author.firstName}</h2>
              <p className={styles.hint}>
                {post.authorFeedRestrictedAt
                  ? t('community.paused', {
                      date: formatDate(
                        todayIst(new Date(post.authorFeedRestrictedAt)),
                        i18n.language,
                      ),
                    })
                  : t('community.pauseHint')}
              </p>
              <div className={styles.actions}>
                {post.authorFeedRestrictedAt ? (
                  <Button
                    disabled={restriction.isPending}
                    onClick={() =>
                      restriction.mutate(
                        { memberId: post.author.id, restrict: false },
                        { onSuccess: () => setMessage(t('community.resumeDone')) },
                      )
                    }
                  >
                    {t('community.resume')}
                  </Button>
                ) : (
                  <Button onClick={() => setPausing(true)}>{t('community.pause')}</Button>
                )}
              </div>
              <p role="status" className={styles.hint}>
                {message}
              </p>
              {restriction.isError && !pausing && (
                <p role="alert" className={styles.error}>
                  {t('community.errors.generic')}
                </p>
              )}
              <ConfirmSheet
                open={pausing}
                title={t('community.confirmPause.title', { name: post.author.firstName })}
                body={t('community.confirmPause.body')}
                confirmLabel={t('community.confirmPause.confirm')}
                danger
                pending={restriction.isPending}
                error={restriction.isError ? t('community.errors.generic') : null}
                onClose={() => setPausing(false)}
                onConfirm={() =>
                  restriction.mutate(
                    { memberId: post.author.id, restrict: true },
                    {
                      onSuccess: () => {
                        setPausing(false);
                        setMessage(t('community.pauseDone'));
                      },
                    },
                  )
                }
              />
            </Card>
          )}

          <section aria-labelledby="community-comments">
            <h2 id="community-comments" className={styles.h2}>
              {t('community.comments')}
            </h2>
            <AdminCommentList postId={post.id} />
          </section>
        </div>
      )}
    </Page>
  );
}
