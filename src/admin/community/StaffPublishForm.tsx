import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ImagePlus } from 'lucide-react';
import { IMAGE_UPLOAD_ACCEPT } from '@contract';
import { Button, SelectField } from '../../components/ui/ui';
import { ApiError } from '../../lib/api';
import { PrepareError, prepareImage, type Prepared } from '../../lib/media/prepareImage';
import { useObjectUrl } from '../../lib/media/useObjectUrl';
import { xhrUpload } from '../../lib/uploads/xhrUpload';
import { feedErrorMessage } from '../../pages/member/feed/feedLabels';
import styles from './Community.module.css';

/** The fixed Community channels (the API validates the slug). Labels come from `feed.channel.*`. */
const STAFF_CHANNELS = ['general', 'transformations', 'nutrition', 'challenges'] as const;

export interface PublishArgs {
  clientId: string;
  mediaId: string;
  caption: string;
  channel: string;
}

const prepareKey = (code: PrepareError['code']) =>
  code === 'heic'
    ? 'feed.reject.heic'
    : code === 'too_large'
      ? 'feed.errors.file_too_large'
      : code === 'corrupt'
        ? 'feed.reject.corrupt'
        : 'feed.errors.notPhoto';

type Stage = { name: 'idle' } | { name: 'uploading'; percent: number } | { name: 'publishing' };

/**
 * Photo (images only), caption and optional channel. Uploads straight to `/admin/media/upload` with
 * progress, then publishes. There is no offline queue for staff: a failure shows Retry, which reuses
 * the same clientId (and the uploaded media, if the upload had finished) so nothing is duplicated.
 */
export function StaffPublishForm({
  kind,
  captionMax,
  withChannel,
  hint,
  publish,
  onPublished,
  onCancel,
}: {
  kind: 'post' | 'story';
  captionMax: number;
  withChannel?: boolean;
  hint?: string;
  publish: (args: PublishArgs) => Promise<unknown>;
  onPublished: () => void;
  onCancel: () => void;
}) {
  const { t } = useTranslation();
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<{ file: File; id: number } | null>(null);
  const [result, setResult] = useState<{
    id: number;
    prepared: Prepared | null;
    error: string | null;
  } | null>(null);
  const [caption, setCaption] = useState('');
  const [channel, setChannel] = useState<string>('general');
  const [stage, setStage] = useState<Stage>({ name: 'idle' });
  const [failure, setFailure] = useState<string | null>(null);
  // One clientId per photo; the media id is kept once the upload has succeeded.
  const attempt = useRef<{ clientId: string; mediaId: string | null }>({
    clientId: crypto.randomUUID(),
    mediaId: null,
  });
  const busy = !!file && result?.id !== file.id;
  const prepared = result?.prepared ?? null;
  const previewUrl = useObjectUrl(prepared?.blob ?? null);
  const working = stage.name !== 'idle';

  useEffect(() => {
    if (!file) return;
    let cancelled = false;
    prepareImage(file.file, { aspect: 'original', kind })
      .then((p) => !cancelled && setResult({ id: file.id, prepared: p, error: null }))
      .catch(
        (e: unknown) =>
          !cancelled &&
          setResult({
            id: file.id,
            prepared: null,
            error: t(prepareKey(e instanceof PrepareError ? e.code : 'not_photo')),
          }),
      );
    return () => {
      cancelled = true;
    };
  }, [file, kind, t]);

  async function submit() {
    if (!prepared || working) return;
    setFailure(null);
    const a = attempt.current;
    try {
      if (!a.mediaId) {
        setStage({ name: 'uploading', percent: 0 });
        const up = await xhrUpload({
          blob: prepared.blob,
          kind,
          clientId: a.clientId,
          path: '/admin/media/upload',
          onProgress: (percent) => setStage({ name: 'uploading', percent }),
        });
        a.mediaId = up.mediaId;
      }
      setStage({ name: 'publishing' });
      await publish({
        clientId: a.clientId,
        mediaId: a.mediaId,
        caption: caption.trim(),
        channel,
      });
      onPublished();
    } catch (e) {
      setFailure(
        e instanceof ApiError && e.code ? feedErrorMessage(t, e) : t('community.composer.failed'),
      );
      setStage({ name: 'idle' });
    }
  }

  return (
    <form
      className={styles.form}
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      <input
        ref={input}
        type="file"
        accept={IMAGE_UPLOAD_ACCEPT.join(',')}
        hidden
        aria-label={t('community.composer.choose')}
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) {
            attempt.current = { clientId: crypto.randomUUID(), mediaId: null };
            setFailure(null);
            setFile({ file: f, id: Date.now() });
          }
          e.target.value = '';
        }}
      />
      <div>
        <Button icon={ImagePlus} disabled={working} onClick={() => input.current?.click()}>
          {file ? t('community.composer.change') : t('community.composer.choose')}
        </Button>
      </div>
      <p className={styles.hint}>{t('community.composer.photosOnly')}</p>
      {result?.error && (
        <p role="alert" className={styles.error}>
          {result.error}
        </p>
      )}
      {busy && (
        <p role="status" className={styles.hint}>
          {t('feed.composer.preparing')}
        </p>
      )}
      {prepared && previewUrl && (
        <img
          className={styles.preview}
          src={previewUrl}
          alt={t('feed.composer.preview')}
          width={prepared.width}
          height={prepared.height}
        />
      )}
      <label className={styles.field}>
        {t('community.composer.caption')}
        <textarea
          className={styles.input}
          rows={3}
          maxLength={captionMax}
          value={caption}
          disabled={working}
          onChange={(e) => setCaption(e.target.value)}
        />
      </label>
      <span className={styles.hint}>
        {t('feed.composer.counter', { count: caption.length, max: captionMax })}
      </span>
      {withChannel && (
        <label className={styles.field}>
          {t('community.composer.channel')}
          <SelectField
            label={t('community.composer.channel')}
            value={channel}
            disabled={working}
            onChange={(e) => setChannel(e.target.value)}
          >
            {STAFF_CHANNELS.map((slug) => (
              <option key={slug} value={slug}>
                {t(`feed.channel.${slug}`)}
              </option>
            ))}
          </SelectField>
        </label>
      )}
      {hint && <p className={styles.hint}>{hint}</p>}
      <p role="status" className={styles.hint}>
        {stage.name === 'uploading'
          ? t('community.composer.uploading', { percent: stage.percent })
          : ''}
      </p>
      {failure && (
        <p role="alert" className={styles.error}>
          {failure}
        </p>
      )}
      <div className={styles.sheetActions}>
        <Button onClick={onCancel}>{t('community.composer.cancel')}</Button>
        <Button
          type="submit"
          variant="primary"
          disabled={!prepared || busy || working || !!result?.error}
        >
          {failure ? t('community.composer.retry') : t('community.composer.submit')}
        </Button>
      </div>
    </form>
  );
}
