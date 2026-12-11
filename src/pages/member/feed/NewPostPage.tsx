import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, ImagePlus, MessageSquare } from 'lucide-react';
import { IMAGE_UPLOAD_ACCEPT, POST_CAPTION_MAX } from '@contract';
import { Page } from '../../../components/ui/Page';
import { Button, LinkButton, SelectField } from '../../../components/ui/ui';
import {
  PrepareError,
  prepareImage,
  type Aspect,
  type Prepared,
} from '../../../lib/media/prepareImage';
import { useObjectUrl } from '../../../lib/media/useObjectUrl';
import { uploadQueue } from '../../../lib/uploads/uploadQueue';
import { useOnline } from '../../../lib/useOnline';
import { channelLabel } from './feedLabels';
import { useFeedMe } from './feedQueries';
import styles from './Feed.module.css';

const ASPECTS: { id: Aspect; key: string }[] = [
  { id: 'original', key: 'feed.composer.aspect.original' },
  { id: 'square', key: 'feed.composer.aspect.square' },
  { id: 'portrait', key: 'feed.composer.aspect.portrait' },
];

function prepareErrorKey(code: PrepareError['code']): string {
  switch (code) {
    case 'heic':
      return 'feed.reject.heic';
    case 'too_large':
      return 'feed.errors.file_too_large';
    case 'corrupt':
      return 'feed.reject.corrupt';
    default:
      return 'feed.errors.notPhoto';
  }
}

/** M12: choose a photo, crop preset, caption and channel; the post goes into the upload queue. */
export default function NewPostPage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const online = useOnline();
  const me = useFeedMe();
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<{ file: File; id: number } | null>(null);
  const [aspect, setAspect] = useState<Aspect>('original');
  // The result carries the request it answers, so "busy" is derived rather than set in an effect.
  const [result, setResult] = useState<{
    key: string;
    prepared: Prepared | null;
    error: string | null;
  } | null>(null);
  const [caption, setCaption] = useState('');
  const [channel, setChannel] = useState('general');
  const channels = me.data?.channels ?? [];
  const key = file ? `${file.id}:${aspect}` : '';
  const busy = !!file && result?.key !== key;
  const prepared = result?.prepared ?? null;
  const error = result?.key === key ? result.error : null;

  useEffect(() => {
    if (!file) return;
    let cancelled = false;
    const done = (prepared: Prepared | null, error: string | null) =>
      !cancelled && setResult({ key, prepared, error });
    prepareImage(file.file, { aspect, kind: 'post' })
      .then((p) => done(p, null))
      .catch((e: unknown) =>
        done(null, t(prepareErrorKey(e instanceof PrepareError ? e.code : 'not_photo'))),
      );
    return () => {
      cancelled = true;
    };
  }, [file, aspect, key, t]);

  const previewUrl = useObjectUrl(prepared?.blob ?? null);

  async function submit() {
    if (!prepared) return;
    await uploadQueue.enqueue({
      clientId: crypto.randomUUID(),
      kind: 'post',
      blob: prepared.blob,
      width: prepared.width,
      height: prepared.height,
      caption: caption.trim(),
      channel,
    });
    void navigate('/member/feed');
  }

  return (
    <Page icon={MessageSquare} title={t('feed.composer.title')} subtitle={t('feed.subtitle')}>
      <form
        className={styles.composer}
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <LinkButton to="/member/feed" icon={ArrowLeft} size="sm">
          {t('feed.back')}
        </LinkButton>

        {/* No `capture`: phones offer both the gallery and the camera. */}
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
        <Button
          variant={prepared ? 'secondary' : 'primary'}
          icon={ImagePlus}
          onClick={() => input.current?.click()}
        >
          {file ? t('feed.composer.change') : t('feed.composer.choose')}
        </Button>
        <p className={styles.hint}>{t('feed.composer.photosOnly')}</p>

        {error && (
          <p role="alert" className={styles.error}>
            {error}
          </p>
        )}
        {busy && (
          <p role="status" className={styles.hint}>
            {t('feed.composer.preparing')}
          </p>
        )}

        {prepared && previewUrl && (
          <>
            <div
              className={styles.preview}
              style={{ aspectRatio: `${prepared.width} / ${prepared.height}` }}
            >
              <img
                src={previewUrl}
                alt={t('feed.composer.preview')}
                width={prepared.width}
                height={prepared.height}
              />
            </div>
            <div
              role="radiogroup"
              aria-label={t('feed.composer.aspectLabel')}
              className={styles.aspects}
            >
              {ASPECTS.map((a) => (
                <button
                  key={a.id}
                  type="button"
                  role="radio"
                  aria-checked={aspect === a.id}
                  className={aspect === a.id ? styles.aspectOn : styles.aspectOff}
                  onClick={() => setAspect(a.id)}
                >
                  {t(a.key)}
                </button>
              ))}
            </div>
          </>
        )}

        <label className={styles.formField}>
          {t('feed.composer.caption')}
          <textarea
            className={styles.textarea}
            rows={3}
            maxLength={POST_CAPTION_MAX}
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            aria-describedby="caption-hint"
          />
        </label>
        <p id="caption-hint" className={styles.hint}>
          {t('feed.composer.captionHint')}
        </p>
        <span className={styles.counter} aria-live="off">
          {t('feed.composer.counter', { count: caption.length, max: POST_CAPTION_MAX })}
        </span>

        <label className={styles.formField}>
          {t('feed.composer.channel')}
          <SelectField
            label={t('feed.composer.channel')}
            value={channel}
            onChange={(e) => setChannel(e.target.value)}
          >
            {channels.length === 0 && <option value="general">General</option>}
            {channels.map((c) => (
              <option key={c.id} value={c.slug}>
                {channelLabel(t, c)}
              </option>
            ))}
          </SelectField>
        </label>

        {!online && (
          <p role="status" className={styles.hint}>
            {t('feed.composer.offline')}
          </p>
        )}
        <Button type="submit" variant="primary" disabled={!prepared || busy || !!error}>
          {t('feed.composer.submit')}
        </Button>
      </form>
    </Page>
  );
}
