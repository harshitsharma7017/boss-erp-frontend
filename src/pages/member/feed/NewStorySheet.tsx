import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ImagePlus } from 'lucide-react';
import { IMAGE_UPLOAD_ACCEPT, STORY_CAPTION_MAX } from '@contract';
import { Sheet } from '../../../components/Sheet';
import { Button } from '../../../components/ui/ui';
import { PrepareError, prepareImage, type Prepared } from '../../../lib/media/prepareImage';
import { useObjectUrl } from '../../../lib/media/useObjectUrl';
import { uploadQueue } from '../../../lib/uploads/uploadQueue';
import styles from './Feed.module.css';

function errorKey(code: PrepareError['code']): string {
  return code === 'heic'
    ? 'feed.reject.heic'
    : code === 'too_large'
      ? 'feed.errors.file_too_large'
      : code === 'corrupt'
        ? 'feed.reject.corrupt'
        : 'feed.errors.notPhoto';
}

/** Add a photo story: same checks and upload queue as posts, kind "story". Disappears after 24 hours. */
export function NewStorySheet({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { t } = useTranslation();
  return (
    <Sheet open={open} onClose={onClose} title={t('feed.stories.newTitle')}>
      <Body onClose={onClose} />
    </Sheet>
  );
}

function Body({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<{ file: File; id: number } | null>(null);
  const [result, setResult] = useState<{
    id: number;
    prepared: Prepared | null;
    error: string | null;
  } | null>(null);
  const [caption, setCaption] = useState('');
  const busy = !!file && result?.id !== file.id;
  const prepared = result?.prepared ?? null;
  const url = useObjectUrl(prepared?.blob ?? null);

  useEffect(() => {
    if (!file) return;
    let cancelled = false;
    prepareImage(file.file, { aspect: 'original', kind: 'story' })
      .then((p) => !cancelled && setResult({ id: file.id, prepared: p, error: null }))
      .catch(
        (e: unknown) =>
          !cancelled &&
          setResult({
            id: file.id,
            prepared: null,
            error: t(errorKey(e instanceof PrepareError ? e.code : 'not_photo')),
          }),
      );
    return () => {
      cancelled = true;
    };
  }, [file, t]);

  async function share() {
    if (!prepared) return;
    await uploadQueue.enqueue({
      clientId: crypto.randomUUID(),
      kind: 'story',
      blob: prepared.blob,
      width: prepared.width,
      height: prepared.height,
      caption: caption.trim(),
      channel: 'general',
    });
    onClose();
  }

  return (
    <form
      className={styles.sheetBody}
      onSubmit={(e) => {
        e.preventDefault();
        void share();
      }}
    >
      <input
        ref={input}
        type="file"
        accept={IMAGE_UPLOAD_ACCEPT.join(',')}
        className={styles.fileInput}
        aria-label={t('feed.composer.choose')}
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) setFile({ file: f, id: Date.now() });
          e.target.value = '';
        }}
      />
      <Button icon={ImagePlus} onClick={() => input.current?.click()}>
        {file ? t('feed.composer.change') : t('feed.composer.choose')}
      </Button>
      <p className={styles.hint}>{t('feed.composer.photosOnly')}</p>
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
      {prepared && url && (
        <div className={styles.storyPreview}>
          <img
            src={url}
            alt={t('feed.composer.preview')}
            width={prepared.width}
            height={prepared.height}
          />
        </div>
      )}
      <label className={styles.formField}>
        {t('feed.stories.caption')}
        <textarea
          className={styles.textarea}
          rows={2}
          maxLength={STORY_CAPTION_MAX}
          value={caption}
          onChange={(e) => setCaption(e.target.value)}
        />
      </label>
      <span className={styles.counter}>
        {t('feed.composer.counter', { count: caption.length, max: STORY_CAPTION_MAX })}
      </span>
      <p className={styles.hint}>{t('feed.stories.expires')}</p>
      <Button type="submit" variant="primary" disabled={!prepared || busy || !!result?.error}>
        {t('feed.stories.shareBtn')}
      </Button>
      <Button onClick={onClose}>{t('common.cancel')}</Button>
    </form>
  );
}
