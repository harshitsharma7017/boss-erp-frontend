import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { useTranslation } from 'react-i18next';
import type { AdminReport } from '@contract';
import { Badge, type Tone } from '../../components/ui/ui';
import { blurhashToDataUrl } from '../../lib/media/blurhash';
import styles from './Moderation.module.css';

type Content = NonNullable<AdminReport['targetContent']>;

const TONES: Record<Content['currentStatus'], Tone> = {
  published: 'success',
  hidden: 'warning',
  deleted: 'critical',
  removed: 'neutral',
  expired: 'neutral',
  gone: 'neutral',
};

/** What was reported, from the snapshot taken at report time, plus its live status as text. */
export function ContentEvidence({
  content,
  author,
}: {
  content: Content;
  author: AdminReport['target'];
}) {
  const { t } = useTranslation();
  const media = content.media;
  const [failed, setFailed] = useState(false);
  const placeholder = useMemo(() => (media ? blurhashToDataUrl(media.blurhash) : null), [media]);
  const postId = content.kind === 'post' ? content.id : content.postId;
  return (
    <div className={styles.evidence} data-testid="content-evidence">
      <div className={styles.evidenceHead}>
        <Badge tone="info">{t(`moderation.content.${content.kind}`)}</Badge>
        <Badge tone={TONES[content.currentStatus]}>
          {t(`moderation.content.status.${content.currentStatus}`)}
        </Badge>
        {author && (
          <span className={styles.meta}>
            {t('moderation.content.by', { name: author.firstName })}
            {author.role !== 'member' && <> · {t('moderation.content.staff')}</>}
          </span>
        )}
      </div>
      {media && !failed && (
        <div
          className={styles.evidenceImg}
          style={{
            aspectRatio: `${media.width} / ${media.height}`,
            ...(placeholder ? { backgroundImage: `url(${placeholder})` } : {}),
          }}
        >
          <img
            src={media.variants.medium.url}
            width={media.variants.medium.width}
            height={media.variants.medium.height}
            alt={t('moderation.content.photoAlt')}
            loading="lazy"
            decoding="async"
            onError={() => setFailed(true)}
          />
        </div>
      )}
      <p className={styles.evidenceText}>{content.text || t('moderation.content.noText')}</p>
      {postId && (
        <Link className={styles.openLink} to={`/admin/community/posts/${postId}`}>
          {t('moderation.content.openPost')}
        </Link>
      )}
    </div>
  );
}
