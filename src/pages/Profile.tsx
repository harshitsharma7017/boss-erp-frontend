import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Eye, EyeOff, UserRound } from 'lucide-react';
import { passwordSchema } from '@contract';
import { ApiError } from '../lib/api';
import { useAuth } from '../lib/auth';
import { Page } from '../components/ui/Page';
import { Avatar, Badge, Button, Card, IconButton } from '../components/ui/ui';
import styles from './Profile.module.css';

// The API's exact 400 message for a wrong current password (routes/auth.ts).
const WRONG_CURRENT = 'Current password is incorrect';

function PasswordField({
  id,
  label,
  hint,
  autoComplete,
  value,
  onChange,
  error,
}: {
  id: string;
  label: string;
  hint?: string;
  autoComplete: string;
  value: string;
  onChange: (v: string) => void;
  error?: string | null;
}) {
  const { t } = useTranslation();
  const [shown, setShown] = useState(false);
  const describedBy = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(' ');
  return (
    <div className={styles.field}>
      <label htmlFor={id}>{label}</label>
      {hint && (
        <span id={`${id}-hint`} className={styles.hint}>
          {hint}
        </span>
      )}
      <div className={styles.inputRow}>
        <input
          id={id}
          className={styles.input}
          type={shown ? 'text' : 'password'}
          autoComplete={autoComplete}
          required
          value={value}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy || undefined}
          onChange={(e) => onChange(e.target.value)}
        />
        <IconButton
          className={styles.toggle}
          icon={shown ? EyeOff : Eye}
          label={t(shown ? 'profile.hide' : 'profile.show', { field: label })}
          aria-pressed={shown}
          onClick={() => setShown((s) => !s)}
        />
      </div>
      <p id={`${id}-error`} className={styles.error} aria-live="polite">
        {error}
      </p>
    </div>
  );
}

/** The signed-in user's own profile (every role): initials avatar and a password change. */
export function Profile() {
  const { t } = useTranslation();
  const { user, changePassword } = useAuth();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState<{ current?: string; next?: string; confirm?: string }>({});
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  if (!user) return null;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setDone(false);
    if (!passwordSchema.safeParse(next).success) {
      return setErrors({ next: t('changePassword.tooShort') });
    }
    if (next !== confirm) return setErrors({ confirm: t('changePassword.mismatch') });
    setBusy(true);
    setErrors({});
    try {
      await changePassword(current, next); // updates the session cache; the user stays signed in
      setCurrent('');
      setNext('');
      setConfirm('');
      setDone(true);
    } catch (err) {
      if (err instanceof ApiError && err.status === 400) {
        // Wrong current password belongs to its field; other 400s (same as old, ...) to the new one.
        setErrors(
          err.message === WRONG_CURRENT
            ? { current: t('profile.wrongCurrent') }
            : { next: err.message },
        );
      } else {
        setErrors({ confirm: t('common.retry') });
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <Page title={t('nav.profile')} icon={UserRound}>
      <div className={styles.stack}>
        <Card pad as="section" aria-label={t('profile.account')}>
          <div className={styles.head}>
            <Avatar name={user.firstName} xl />
            <div className={styles.who}>
              <span className={styles.name}>{user.firstName}</span>
              <span className={styles.email}>{user.email}</span>
              <Badge className={styles.role}>{t(`users.roles.${user.role}`)}</Badge>
            </div>
          </div>
        </Card>

        <Card pad as="section" aria-labelledby="pw-title">
          <form className={styles.section} onSubmit={(e) => void onSubmit(e)} noValidate>
            <h2 id="pw-title">{t('changePassword.title')}</h2>
            <p className={styles.note}>{t('profile.signOutOthers')}</p>
            <PasswordField
              id="pw-current"
              label={t('profile.current')}
              hint={t('profile.currentHint')}
              autoComplete="current-password"
              value={current}
              onChange={setCurrent}
              error={errors.current}
            />
            <PasswordField
              id="pw-new"
              label={t('changePassword.new')}
              autoComplete="new-password"
              value={next}
              onChange={setNext}
              error={errors.next}
            />
            <PasswordField
              id="pw-confirm"
              label={t('changePassword.confirm')}
              autoComplete="new-password"
              value={confirm}
              onChange={setConfirm}
              error={errors.confirm}
            />
            <p role="status" className={styles.success}>
              {done ? t('profile.success') : ''}
            </p>
            <div className={styles.actions}>
              <Button type="submit" variant="primary" disabled={busy}>
                {t('changePassword.submit')}
              </Button>
            </div>
          </form>
        </Card>
      </div>
    </Page>
  );
}
