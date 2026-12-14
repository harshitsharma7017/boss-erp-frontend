import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ImagePlus, Trash2 } from 'lucide-react';
import {
  EVENT_DESCRIPTION_MAX,
  EVENT_LOCATION_MAX,
  EVENT_TITLE_MAX,
  IMAGE_UPLOAD_ACCEPT,
  type AdminEvent,
  type UpdateEvent,
} from '@contract';
import { Sheet } from '../../components/Sheet';
import { Button, SelectField } from '../../components/ui/ui';
import { ApiError } from '../../lib/api';
import { TIME_OPTIONS, tomorrow } from '../../lib/dates';
import { PrepareError, prepareImage, type Prepared } from '../../lib/media/prepareImage';
import { useObjectUrl } from '../../lib/media/useObjectUrl';
import { xhrUpload } from '../../lib/uploads/xhrUpload';
import { feedErrorMessage } from '../../pages/member/feed/feedLabels';
import { useEventMutations } from './adminEventsQueries';
import styles from '../community/Community.module.css';
import own from './EventsAdmin.module.css';

type Fields = {
  title: string;
  date: string;
  startTime: string;
  endTime: string;
  location: string;
  description: string;
};

const fieldsOf = (e: AdminEvent): Fields => ({
  title: e.title,
  date: e.date,
  startTime: e.startTime,
  endTime: e.endTime,
  location: e.location,
  description: e.description,
});

/**
 * Create or edit an event. The photo is optional and goes through the same images-only pipeline
 * as staff posts (uploaded as kind `event`). Retry reuses the clientId and the uploaded photo.
 */
export function EventFormSheet({
  open,
  event,
  onClose,
  onSaved,
}: {
  open: boolean;
  /** The event to edit; none to create. */
  event: AdminEvent | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { t } = useTranslation();
  const { create, update } = useEventMutations();
  const blank: Fields = {
    title: '',
    date: tomorrow(),
    startTime: '06:00',
    endTime: '07:00',
    location: t('adminEvents.form.defaultLocation'),
    description: '',
  };
  const [f, setF] = useState<Fields>(event ? fieldsOf(event) : blank);
  const [file, setFile] = useState<File | null>(null);
  const [prepared, setPrepared] = useState<Prepared | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [removePhoto, setRemovePhoto] = useState(false);
  const [stage, setStage] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const attempt = useRef<{ clientId: string; mediaId: string | null }>({
    clientId: crypto.randomUUID(),
    mediaId: null,
  });
  const input = useRef<HTMLInputElement>(null);
  const previewUrl = useObjectUrl(prepared?.blob ?? null);
  const set = (k: keyof Fields) => (e: { target: { value: string } }) =>
    setF((x) => ({ ...x, [k]: e.target.value }));

  useEffect(() => {
    if (!file) return;
    let cancelled = false;
    prepareImage(file, { aspect: 'original', kind: 'post' })
      .then((p) => !cancelled && (setPrepared(p), setPhotoError(null)))
      .catch((e: unknown) => {
        if (cancelled) return;
        setPrepared(null);
        setPhotoError(
          t(
            e instanceof PrepareError && e.code === 'too_large'
              ? 'feed.errors.file_too_large'
              : e instanceof PrepareError && e.code === 'heic'
                ? 'feed.reject.heic'
                : 'feed.errors.notPhoto',
          ),
        );
      });
    return () => {
      cancelled = true;
    };
  }, [file, t]);

  const working = stage !== null;
  const hasPhoto = !!prepared || (!!event?.photo && !removePhoto);

  async function submit() {
    if (working) return;
    setFailure(null);
    const a = attempt.current;
    try {
      if (prepared && !a.mediaId) {
        setStage(t('adminEvents.form.uploading', { percent: 0 }));
        a.mediaId = (
          await xhrUpload({
            blob: prepared.blob,
            kind: 'event',
            clientId: a.clientId,
            path: '/admin/media/upload',
            onProgress: (percent) => setStage(t('adminEvents.form.uploading', { percent })),
          })
        ).mediaId;
      }
      setStage(t('adminEvents.form.saving'));
      const fields = { ...f, title: f.title.trim(), location: f.location.trim() };
      if (event) {
        // Only what changed, so an unchanged start is not checked against the clock again.
        const before = fieldsOf(event);
        const body: UpdateEvent = Object.fromEntries(
          Object.entries(fields).filter(([k, v]) => before[k as keyof Fields] !== v),
        );
        if (a.mediaId) body.mediaId = a.mediaId;
        else if (removePhoto) body.mediaId = null;
        await update.mutateAsync({ id: event.id, ...body });
      } else {
        await create.mutateAsync({
          clientId: a.clientId,
          ...fields,
          ...(a.mediaId ? { mediaId: a.mediaId } : {}),
        });
      }
      onSaved();
    } catch (e) {
      const code = e instanceof ApiError ? e.code : undefined;
      setFailure(
        code && t(`adminEvents.errors.${code}`, { defaultValue: '' })
          ? t(`adminEvents.errors.${code}`)
          : e instanceof ApiError && code
            ? feedErrorMessage(t, e)
            : t('adminEvents.form.failed'),
      );
    } finally {
      setStage(null);
    }
  }

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={event ? t('adminEvents.form.titleEdit') : t('adminEvents.form.titleNew')}
      focusTitle
      tall
    >
      <form
        className={styles.form}
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <label className={styles.field}>
          {t('adminEvents.form.title')}
          <input
            className={styles.input}
            required
            minLength={3}
            maxLength={EVENT_TITLE_MAX}
            value={f.title}
            onChange={set('title')}
          />
        </label>
        <label className={styles.field}>
          {t('adminEvents.form.date')}
          <input
            className={styles.input}
            type="date"
            required
            value={f.date}
            onChange={set('date')}
          />
        </label>
        <div className={own.times}>
          <label className={styles.field}>
            {t('adminEvents.form.start')}
            <SelectField
              label={t('adminEvents.form.start')}
              value={f.startTime}
              onChange={set('startTime')}
            >
              {TIME_OPTIONS.map((x) => (
                <option key={x}>{x}</option>
              ))}
            </SelectField>
          </label>
          <label className={styles.field}>
            {t('adminEvents.form.end')}
            <SelectField
              label={t('adminEvents.form.end')}
              value={f.endTime}
              onChange={set('endTime')}
            >
              {TIME_OPTIONS.map((x) => (
                <option key={x}>{x}</option>
              ))}
            </SelectField>
          </label>
        </div>
        <label className={styles.field}>
          {t('adminEvents.form.location')}
          <input
            className={styles.input}
            required
            maxLength={EVENT_LOCATION_MAX}
            value={f.location}
            onChange={set('location')}
          />
        </label>
        <label className={styles.field}>
          {t('adminEvents.form.description')}
          <textarea
            className={styles.input}
            rows={4}
            maxLength={EVENT_DESCRIPTION_MAX}
            value={f.description}
            onChange={set('description')}
          />
        </label>
        <span className={styles.hint}>
          {t('adminEvents.form.counter', {
            count: f.description.length,
            max: EVENT_DESCRIPTION_MAX,
          })}
        </span>

        <fieldset className={own.photo}>
          <legend>{t('adminEvents.form.photo')}</legend>
          <input
            ref={input}
            type="file"
            accept={IMAGE_UPLOAD_ACCEPT.join(',')}
            hidden
            aria-label={t('adminEvents.form.choose')}
            onChange={(e) => {
              const picked = e.target.files?.[0];
              if (picked) {
                attempt.current = { ...attempt.current, mediaId: null };
                setRemovePhoto(false);
                setFile(picked);
              }
              e.target.value = '';
            }}
          />
          <div className={own.photoActions}>
            <Button icon={ImagePlus} disabled={working} onClick={() => input.current?.click()}>
              {hasPhoto ? t('adminEvents.form.change') : t('adminEvents.form.choose')}
            </Button>
            {hasPhoto && (
              <Button
                icon={Trash2}
                disabled={working}
                onClick={() => {
                  setFile(null);
                  setPrepared(null);
                  attempt.current = { ...attempt.current, mediaId: null };
                  setRemovePhoto(true);
                }}
              >
                {t('adminEvents.form.remove')}
              </Button>
            )}
          </div>
          <p className={styles.hint}>{t('adminEvents.form.photosOnly')}</p>
          {photoError && (
            <p role="alert" className={styles.error}>
              {photoError}
            </p>
          )}
          {(previewUrl || (event?.photo && !removePhoto)) && (
            <img
              className={styles.preview}
              src={previewUrl ?? event!.photo!.variants.medium.url}
              alt={t('adminEvents.form.preview')}
            />
          )}
        </fieldset>

        <p role="status" className={styles.hint}>
          {stage ?? ''}
        </p>
        {failure && (
          <p role="alert" className={styles.error}>
            {failure}
          </p>
        )}
        <div className={styles.sheetActions}>
          <Button onClick={onClose}>{t('adminEvents.form.cancel')}</Button>
          <Button type="submit" variant="primary" disabled={working || !!photoError}>
            {failure
              ? t('adminEvents.form.retry')
              : event
                ? t('adminEvents.form.save')
                : t('adminEvents.form.create')}
          </Button>
        </div>
      </form>
    </Sheet>
  );
}
