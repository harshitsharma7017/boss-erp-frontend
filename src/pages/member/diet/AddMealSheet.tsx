import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Camera, PencilLine } from 'lucide-react';
import {
  IMAGE_UPLOAD_ACCEPT,
  MEAL_CUSTOM_LABEL_MAX,
  MEAL_SLOTS,
  type DietDay,
  type Meal,
  type MealSlot,
} from '@contract';
import { Sheet } from '../../../components/Sheet';
import { Button } from '../../../components/ui/ui';
import { PrepareError, prepareImage, type Prepared } from '../../../lib/media/prepareImage';
import { useObjectUrl } from '../../../lib/media/useObjectUrl';
import { useOnline } from '../../../lib/useOnline';
import { ConsentSheet } from './ConsentSheet';
import { dietErrorKey, dietErrorRetryable } from './dietErrors';
import { useConsent, useCreateMeal, useRefreshDiet } from './dietQueries';
import { postMealPhoto } from './dietUpload';
import { Field } from './Field';
import { MealEditor } from './MealEditor';
import { MealReview } from './MealReview';
import { photoBlock } from './dietUi';
import { defaultSlot } from './slotDefault';
import styles from './Diet.module.css';

type Step = 'pick' | 'photo' | 'review' | 'manual';
type Phase = 'preparing' | 'uploading' | 'estimating' | 'failed';

const PREPARE_KEY: Record<PrepareError['code'], string> = {
  heic: 'feed.reject.heic',
  too_large: 'feed.errors.file_too_large',
  corrupt: 'feed.reject.corrupt',
  not_photo: 'feed.errors.notPhoto',
};

/** Add a meal: pick the slot, then a photo (upload, estimate, review) or entry by hand. */
export function AddMealSheet({
  open,
  day,
  initialSlot,
  onClose,
}: {
  open: boolean;
  day: DietDay;
  initialSlot?: MealSlot | undefined;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  return (
    <Sheet open={open} onClose={onClose} tall title={t('diet.add.title')}>
      <Body day={day} initialSlot={initialSlot} onClose={onClose} />
    </Sheet>
  );
}

function Body({
  day,
  initialSlot,
  onClose,
}: {
  day: DietDay;
  initialSlot: MealSlot | undefined;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const online = useOnline();
  const refresh = useRefreshDiet();
  const consent = useConsent();
  const create = useCreateMeal();
  const input = useRef<HTMLInputElement>(null);
  const abort = useRef<AbortController | null>(null);
  const clientId = useRef('');
  const manualId = useRef(crypto.randomUUID());
  const [slot, setSlot] = useState<MealSlot>(initialSlot ?? defaultSlot());
  const [label, setLabel] = useState('');
  const [step, setStep] = useState<Step>('pick');
  const [phase, setPhase] = useState<Phase>('preparing');
  const [percent, setPercent] = useState(0);
  const [error, setError] = useState<{ key: string; retryable: boolean } | null>(null);
  const [prepared, setPrepared] = useState<Prepared | null>(null);
  const [draft, setDraft] = useState<Meal | null>(null);
  const [pending, setPending] = useState<File | null>(null);
  const [consentError, setConsentError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const preview = useObjectUrl(prepared?.blob ?? null);
  const ai = day.ai;
  const blocked = photoBlock(ai, t);
  const labelMissing = slot === 'custom' && !label.trim();
  const customLabel = slot === 'custom' ? label.trim() : undefined;

  useEffect(() => () => abort.current?.abort(), []);

  async function send(blob: Blob, id: string) {
    setPhase('uploading');
    setPercent(0);
    setError(null);
    const controller = new AbortController();
    abort.current = controller;
    try {
      const { meal } = await postMealPhoto(
        { blob, clientId: id, date: day.date, slot, customLabel },
        (p) => {
          setPercent(p);
          if (p >= 100) setPhase('estimating');
        },
        controller.signal,
      );
      refresh();
      setDraft(meal);
      setStep('review');
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return;
      refresh(); // the day's photo count and consent may have changed
      setError({ key: dietErrorKey(e), retryable: dietErrorRetryable(e) });
      setPhase('failed');
    }
  }

  async function run(file: File) {
    setStep('photo');
    setPhase('preparing');
    setError(null);
    setPrepared(null);
    let p: Prepared;
    try {
      p = await prepareImage(file, { aspect: 'original', kind: 'meal' });
    } catch (e) {
      setError({
        key: PREPARE_KEY[e instanceof PrepareError ? e.code : 'not_photo'],
        retryable: false,
      });
      setPhase('failed');
      return;
    }
    setPrepared(p);
    clientId.current = crypto.randomUUID();
    await send(p.blob, clientId.current);
  }

  function chosen(file: File) {
    if (labelMissing) return;
    if (!ai.consented) {
      setConsentError(null);
      setPending(file);
      return;
    }
    void run(file);
  }

  function agree() {
    const file = pending;
    setConsentError(null);
    consent.mutate(true, {
      onSuccess: () => {
        setPending(null);
        if (file) void run(file);
      },
      onError: (e) => setConsentError(t(dietErrorKey(e))),
    });
  }

  function cancel() {
    abort.current?.abort();
    setStep('pick');
  }

  const working = phase !== 'failed';
  return (
    <div className={styles.stack}>
      <input
        ref={input}
        type="file"
        accept="image/*"
        data-accept={IMAGE_UPLOAD_ACCEPT.join(',')}
        className={styles.fileInput}
        aria-label={t('diet.add.choosePhoto')}
        tabIndex={-1}
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (f) chosen(f);
        }}
      />

      {step === 'pick' && (
        <>
          <fieldset className={styles.segments}>
            <legend className={styles.fieldLabel}>{t('diet.add.slot')}</legend>
            {MEAL_SLOTS.map((s) => (
              <label key={s} className={styles.segment}>
                <input
                  type="radio"
                  name="slot"
                  value={s}
                  checked={slot === s}
                  onChange={() => setSlot(s)}
                />
                <span>{t(`diet.slots.${s}`)}</span>
              </label>
            ))}
          </fieldset>
          {slot === 'custom' && (
            <Field label={t('diet.customLabel')}>
              <input
                className={styles.input}
                value={label}
                maxLength={MEAL_CUSTOM_LABEL_MAX}
                placeholder={t('diet.customPlaceholder')}
                onChange={(e) => setLabel(e.target.value)}
              />
            </Field>
          )}
          <Button
            variant="primary"
            icon={Camera}
            disabled={!!blocked || labelMissing || !online}
            aria-describedby={blocked ? 'diet-photo-why' : undefined}
            onClick={() => input.current?.click()}
          >
            {t('diet.add.choosePhoto')}
          </Button>
          <Button
            icon={PencilLine}
            disabled={labelMissing}
            onClick={() => {
              setSaveError(null);
              setStep('manual');
            }}
          >
            {t('diet.add.byHand')}
          </Button>
          {blocked ? (
            <p id="diet-photo-why" className={styles.muted}>
              {blocked}
            </p>
          ) : (
            <p className={styles.muted}>
              {t('diet.ai.remaining', { count: Math.max(0, ai.dailyLimit - ai.usedToday) })}
            </p>
          )}
          {!online && <p className={styles.muted}>{t('diet.offline')}</p>}
        </>
      )}

      {step === 'photo' && (
        <>
          {preview && prepared && (
            <img
              className={styles.photo}
              src={preview}
              alt={t('diet.add.previewAlt')}
              width={prepared.width}
              height={prepared.height}
            />
          )}
          <div role="status" aria-live="polite" className={styles.progressText}>
            {phase === 'preparing' && t('feed.composer.preparing')}
            {phase === 'uploading' && t('diet.add.uploading', { percent })}
            {phase === 'estimating' && t('diet.add.estimating')}
          </div>
          {working && (
            <>
              <progress
                className={styles.progress}
                max={100}
                value={phase === 'estimating' ? undefined : percent}
                aria-label={t('diet.add.estimating')}
              />
              <Button onClick={cancel}>{t('diet.add.cancel')}</Button>
            </>
          )}
          {error && (
            <>
              <p role="alert" className={styles.error}>
                {t(error.key)}
              </p>
              {error.retryable && prepared && (
                <Button
                  variant="primary"
                  onClick={() => void send(prepared.blob, clientId.current)}
                >
                  {t('diet.add.retry')}
                </Button>
              )}
              <Button onClick={() => setStep('pick')}>{t('diet.add.back')}</Button>
            </>
          )}
        </>
      )}

      {step === 'review' && draft && (
        <>
          <h3 className={styles.subtitle}>{t('diet.add.reviewTitle')}</h3>
          <MealReview meal={draft} onDone={onClose} />
        </>
      )}

      {step === 'manual' && (
        <>
          <h3 className={styles.subtitle}>{t('diet.add.manualTitle')}</h3>
          <MealEditor
            initialItems={[]}
            saveLabel={t('diet.editor.save')}
            saving={create.isPending}
            error={saveError}
            onSave={(v) => {
              setSaveError(null);
              create.mutate(
                {
                  clientId: manualId.current,
                  date: day.date,
                  slot,
                  ...(customLabel ? { customLabel } : {}),
                  items: v.items,
                },
                { onSuccess: onClose, onError: (e) => setSaveError(t(dietErrorKey(e))) },
              );
            }}
          >
            <Button onClick={() => setStep('pick')}>{t('diet.add.back')}</Button>
          </MealEditor>
        </>
      )}

      <ConsentSheet
        open={!!pending}
        busy={consent.isPending}
        error={consentError}
        onAgree={agree}
        onClose={() => setPending(null)}
      />
    </div>
  );
}
