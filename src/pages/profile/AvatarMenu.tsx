import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Camera, Eye, Trash2 } from 'lucide-react';
import { Sheet } from '../../components/Sheet';
import { Button } from '../../components/ui/ui';
import { ApiError } from '../../lib/api';
import { useAuth } from '../../lib/auth';
import { putAvatar } from '../../lib/avatarUpload';
import { PrepareError, prepareImage } from '../../lib/media/prepareImage';
import { useObjectUrl } from '../../lib/media/useObjectUrl';
import styles from './AvatarMenu.module.css';

const ERROR_KEYS = new Set([
  'file_too_large',
  'image_too_small',
  'image_too_large',
  'unsupported_image',
  'network',
]);

type Step = 'closed' | 'menu' | 'view' | 'confirm' | 'upload';

/**
 * The profile photo button for any signed-in role. `children` is the avatar drawn inside the button.
 * Tapping it opens a small menu sheet: View photo, Change (Choose) photo, Remove photo (the first and
 * last only with a photo). Change opens the file chooser at once; the upload then shows a preview and
 * progress. Remove asks for confirmation first. Focus returns to the button when a sheet closes.
 */
export function AvatarMenu({ className, children }: { className?: string; children: ReactNode }) {
  const { t } = useTranslation();
  const { user, setSession, removeAvatar } = useAuth();
  const trigger = useRef<HTMLButtonElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [step, setStep] = useState<Step>('closed');
  const [blob, setBlob] = useState<Blob | null>(null);
  const [percent, setPercent] = useState(0);
  const [busy, setBusy] = useState<'upload' | 'remove' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const preview = useObjectUrl(blob);
  const wasOpen = useRef(false);

  // Each sheet restores focus to whatever was focused when it opened, which is lost when one sheet
  // hands over to the next: always land on the avatar when everything has closed.
  useEffect(() => {
    if (step !== 'closed') wasOpen.current = true;
    else if (wasOpen.current) {
      wasOpen.current = false;
      trigger.current?.focus();
    }
  }, [step]);

  if (!user) return null;
  const hasPhoto = Boolean(user.avatarUrl);
  // A sheet's own `close` event arrives after the next step was set: only reset the step it owns.
  const closeIf = (own: Step) => () => setStep((s) => (s === own ? 'closed' : s));

  function chooseFile() {
    setError(null);
    setStep('closed');
    input.current?.click(); // inside the tap, so the browser allows the chooser
  }

  async function onPick(file: File | undefined) {
    if (!file) return;
    setError(null);
    setPercent(0);
    setBusy('upload');
    setStep('upload');
    try {
      const prepared = await prepareImage(file, { aspect: 'square', kind: 'post' });
      setBlob(prepared.blob);
      setSession(await putAvatar(prepared.blob, setPercent));
      setBlob(null);
      setBusy(null);
      setStep('closed');
    } catch (err) {
      const code =
        err instanceof PrepareError
          ? err.code
          : err instanceof ApiError && err.code && ERROR_KEYS.has(err.code)
            ? err.code
            : 'generic';
      setError(t([`profile.photo.errors.${code}`, 'profile.photo.errors.generic']));
      setBlob(null);
      setBusy(null);
      setStep('upload'); // show the error even if the sheet was dismissed meanwhile
    }
  }

  async function onRemove() {
    setError(null);
    setBusy('remove');
    try {
      await removeAvatar();
      setBusy(null);
      setStep('closed');
    } catch {
      setError(t('profile.photo.errors.generic'));
      setBusy(null);
    }
  }

  return (
    <>
      <button
        ref={trigger}
        type="button"
        className={className}
        aria-label={t('profile.photo.options')}
        aria-haspopup="dialog"
        onClick={() => setStep('menu')}
      >
        {children}
      </button>
      <input
        ref={input}
        type="file"
        accept="image/*"
        hidden
        data-testid="avatar-file"
        onChange={(e) => {
          void onPick(e.target.files?.[0]);
          e.target.value = ''; // the same file can be picked again after an error
        }}
      />

      <Sheet open={step === 'menu'} onClose={closeIf('menu')} title={t('profile.photo.options')}>
        <div className={styles.body}>
          {hasPhoto && (
            <Button icon={Eye} onClick={() => setStep('view')}>
              {t('profile.photo.view')}
            </Button>
          )}
          <Button icon={Camera} onClick={chooseFile}>
            {t(hasPhoto ? 'profile.photo.change' : 'profile.photo.choose')}
          </Button>
          {hasPhoto && (
            <Button
              variant="danger"
              icon={Trash2}
              onClick={() => {
                setError(null);
                setStep('confirm');
              }}
            >
              {t('profile.photo.remove')}
            </Button>
          )}
        </div>
      </Sheet>

      <Sheet open={step === 'view'} onClose={closeIf('view')} title={t('profile.photo.title')}>
        <div className={styles.body}>
          {user.avatarUrl && (
            <img
              className={styles.large}
              src={user.avatarUrl}
              alt={t('profile.photo.viewAlt', { name: user.firstName })}
            />
          )}
          <Button onClick={() => setStep('closed')}>{t('profile.photo.close')}</Button>
        </div>
      </Sheet>

      <Sheet
        open={step === 'confirm'}
        onClose={closeIf('confirm')}
        title={t('profile.photo.confirmTitle')}
      >
        <div className={styles.body}>
          <p className={styles.text}>{t('profile.photo.confirmBody')}</p>
          {error && (
            <p role="alert" className={styles.error}>
              {error}
            </p>
          )}
          <Button variant="danger" disabled={busy !== null} onClick={() => void onRemove()}>
            {t('profile.photo.remove')}
          </Button>
          <Button disabled={busy !== null} onClick={() => setStep('closed')}>
            {t('common.cancel')}
          </Button>
        </div>
      </Sheet>

      <Sheet open={step === 'upload'} onClose={closeIf('upload')} title={t('profile.photo.title')}>
        <div className={styles.body}>
          {preview && (
            <img className={styles.preview} src={preview} alt={t('profile.photo.preview')} />
          )}
          {busy === 'upload' && (
            <label className={styles.progress}>
              {t('profile.photo.uploading')}
              <progress max={100} value={percent} />
            </label>
          )}
          {error && (
            <p role="alert" className={styles.error}>
              {error}
            </p>
          )}
          <Button icon={Camera} disabled={busy !== null} onClick={chooseFile}>
            {t(hasPhoto ? 'profile.photo.change' : 'profile.photo.choose')}
          </Button>
          <Button disabled={busy !== null} onClick={() => setStep('closed')}>
            {t('profile.photo.close')}
          </Button>
        </div>
      </Sheet>
    </>
  );
}
