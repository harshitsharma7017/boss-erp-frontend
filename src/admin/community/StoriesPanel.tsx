import { useTranslation } from 'react-i18next';
import { Badge, Button, Card, EmptyState } from '../../components/ui/ui';
import { formatRelative } from '../../lib/dates';
import { ContentStatusBadge } from './ContentStatusBadge';
import { ModerationActions } from './ModerationActions';
import { useAdminStories } from './communityQueries';
import styles from './Community.module.css';

/** Active stories (and expired ones with open reports): the challenge first. */
export function StoriesPanel() {
  const { t, i18n } = useTranslation();
  const query = useAdminStories();
  const stories = [...(query.data?.stories ?? [])].sort(
    (a, b) => Number(b.isChallenge) - Number(a.isChallenge),
  );
  return (
    <section aria-labelledby="community-stories" className={styles.stories}>
      <h2 id="community-stories" className={styles.h2}>
        {t('community.stories')}
      </h2>
      {query.isPending && (
        <p role="status" className={styles.hint}>
          {t('app.loading')}
        </p>
      )}
      {query.isError && (
        <Card>
          <EmptyState title={t('community.loadError')}>
            <Button onClick={() => void query.refetch()}>{t('common.retry')}</Button>
          </EmptyState>
        </Card>
      )}
      {query.data && stories.length === 0 && (
        <p className={styles.hint}>{t('community.noStories')}</p>
      )}
      {stories.length > 0 && (
        <ul className={styles.list}>
          {stories.map((s) => (
            <Card as="li" key={s.id} className={styles.postRow}>
              <img
                className={styles.thumb}
                src={s.media.variants.thumb.url}
                width={64}
                height={64}
                alt={t('community.thumb')}
                loading="lazy"
                decoding="async"
              />
              <div className={styles.postInfo}>
                <div className={styles.line}>
                  <strong>{s.author.firstName}</strong>
                  {s.isChallenge && <Badge tone="info">{t('community.challenge')}</Badge>}
                  <span className={styles.meta}>
                    <time dateTime={s.createdAt}>{formatRelative(s.createdAt, i18n.language)}</time>
                  </span>
                  <ContentStatusBadge status={s.status} />
                  {s.openReports > 0 && (
                    <Badge tone="warning">
                      {t('community.openReports', { count: s.openReports })}
                    </Badge>
                  )}
                </div>
                {s.caption && <p className={styles.caption}>{s.caption}</p>}
              </div>
              <div className={styles.actions}>
                <ModerationActions
                  kind="stories"
                  id={s.id}
                  status={s.status}
                  name={s.author.firstName}
                />
              </div>
            </Card>
          ))}
        </ul>
      )}
    </section>
  );
}
