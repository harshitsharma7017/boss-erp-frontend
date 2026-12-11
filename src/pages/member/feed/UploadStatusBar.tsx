import { useTranslation } from 'react-i18next';
import { useObjectUrl } from '../../../lib/media/useObjectUrl';
import { Button } from '../../../components/ui/ui';
import type { UploadJob } from '../../../lib/uploads/idb';
import { useUploads } from '../../../lib/uploads/useUploads';
import { uploadQueue } from '../../../lib/uploads/uploadQueue';
import { feedErrorMessage } from './feedLabels';
import { ApiError } from '../../../lib/api';
import styles from './Feed.module.css';

function Thumb({ blob }: { blob: Blob }) {
  const url = useObjectUrl(blob);
  return <img className={styles.upThumb} src={url} alt="" width={32} height={32} />;
}

function statusText(t: ReturnType<typeof useTranslation>['t'], job: UploadJob): string {
  switch (job.status) {
    case 'queued':
      return job.attempts > 0 ? t('feed.upload.waitingOnline') : t('feed.upload.queued');
    case 'uploading':
      return t('feed.upload.uploading', { percent: job.progress });
    case 'processing':
      return t('feed.upload.processing');
    case 'creating':
      return t('feed.upload.creating');
    case 'done':
      return t('feed.upload.done');
    case 'waiting_online':
      return t('feed.upload.waitingOnline');
    case 'failed':
      return feedErrorMessage(
        t,
        new ApiError(0, '', job.error, job.errorReason ? { reason: job.errorReason } : undefined),
      );
  }
}

/** Queued posts and stories, above the feed. Fixed row height so the feed below never moves. */
export function UploadStatusBar() {
  const { t } = useTranslation();
  const jobs = useUploads();
  if (jobs.length === 0) return null;
  return (
    <div
      className={styles.uploads}
      role="region"
      aria-label={t('feed.upload.region')}
      aria-live="polite"
    >
      {jobs.map((job) => (
        <div key={job.clientId} className={styles.upRow} data-status={job.status}>
          <Thumb blob={job.blob} />
          <span className={styles.upText}>
            <strong>{job.kind === 'story' ? t('feed.upload.story') : t('feed.upload.post')}</strong>{' '}
            {statusText(t, job)}
          </span>
          {(job.status === 'uploading' || job.status === 'processing') && (
            <progress
              className={styles.upProgress}
              max={100}
              value={job.progress}
              aria-hidden="true"
            />
          )}
          {job.status === 'failed' && (
            <>
              {(job.error === 'network' ||
                /^\d+$/.test(job.error ?? '') ||
                job.error === 'media_busy' ||
                job.error === 'rate_limited') && (
                <Button size="sm" onClick={() => uploadQueue.retry(job.clientId)}>
                  {t('feed.upload.retry')}
                </Button>
              )}
              <Button size="sm" onClick={() => void uploadQueue.discard(job.clientId)}>
                {t('feed.upload.discard')}
              </Button>
            </>
          )}
        </div>
      ))}
    </div>
  );
}
