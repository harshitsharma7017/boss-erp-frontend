import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Eye, EyeOff, UserRound } from 'lucide-react';
import { phoneSchema, passwordSchema } from '@contract';
import { ApiError } from '../lib/api';
import { useAuth } from '../lib/auth';
import { formatPhone } from '../lib/phone';
import { Page } from '../components/ui/Page';
import { Avatar, Badge, Button, Card, IconButton } from '../components/ui/ui';
import { useRankingPreference } from './member/home/homeQueries';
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

/** Own contact number: shown, and editable. Visible only to the user and to owner/admin. */
/** Members only: leave or rejoin the gym ranking. Only the member ever sees their own rank. */
function RankingCard() {
  const { t } = useTranslation();
  const { query, save } = useRankingPreference(true);
  const included = query.data ? !query.data.rankingOptOut : true;
  return (
    <Card pad as="section" aria-labelledby="ranking-title">
      <div className={styles.section}>
        <h2 id="ranking-title">{t('profile.ranking.title')}</h2>
        <label className={styles.switchRow}>
          <input
            type="checkbox"
            role="switch"
            checked={included}
            disabled={!query.data || save.isPending}
            aria-describedby="ranking-hint"
            onChange={(e) => save.mutate(!e.target.checked)}
          />
          {t('profile.ranking.label')}
        </label>
        <p id="ranking-hint" className={styles.note}>
          {t('profile.ranking.hint')}
        </p>
        {save.isError && (
          <p role="alert" className={styles.error}>
            {t('profile.ranking.failed')}
          </p>
        )}
      </div>
    </Card>
  );
}

function PhoneCard() {
  const { t } = useTranslation();
  const { user, updatePhone } = useAuth();
  const [editing, setEditing] = useState(false);
  const [digits, setDigits] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  if (!user) return null;
  const missing = !user.phone;
  const open = editing || missing;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setSaved(false);
    if (!phoneSchema.safeParse(`+91${digits}`).success) return setError(t('users.invalidPhone'));
    setBusy(true);
    setError(null);
    try {
      await updatePhone(`+91${digits}`);
      setEditing(false);
      setDigits('');
      setSaved(true);
    } catch (err) {
      setError(
        err instanceof ApiError && err.status === 409 ? t('profile.phoneTaken') : t('common.retry'),
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card pad as="section" aria-labelledby="phone-title">
      <div className={styles.section}>
        <h2 id="phone-title">{t('profile.phoneTitle')}</h2>
        {missing && <p className={styles.prompt}>{t('profile.phonePrompt')}</p>}
        {!missing && !open && <p className={styles.phone}>{formatPhone(user.phone!)}</p>}
        <p className={styles.note}>{t('profile.phoneNote')}</p>
        {open ? (
          <form className={styles.section} onSubmit={(e) => void onSubmit(e)} noValidate>
            <div className={styles.field}>
              <label htmlFor="pf-phone">{t('profile.phoneLabel')}</label>
              <input
                id="pf-phone"
                className={styles.input}
                inputMode="numeric"
                autoComplete="tel-national"
                maxLength={10}
                placeholder="9XXXXXXXXX"
                value={digits}
                aria-invalid={error ? true : undefined}
                aria-describedby="pf-phone-error"
                onChange={(e) => setDigits(e.target.value.replace(/\D/g, ''))}
              />
              <p id="pf-phone-error" className={styles.error} aria-live="polite">
                {error}
              </p>
            </div>
            <div className={styles.actions}>
              <Button type="submit" variant="primary" disabled={busy}>
                {t('profile.phoneSave')}
              </Button>
              {!missing && (
                <Button
                  onClick={() => {
                    setEditing(false);
                    setError(null);
                  }}
                >
                  {t('requests.admin.cancel')}
                </Button>
              )}
            </div>
          </form>
        ) : (
          <div className={styles.actions}>
            <Button onClick={() => setEditing(true)}>{t('profile.phoneEdit')}</Button>
          </div>
        )}
        <p role="status" className={styles.success}>
          {saved ? t('profile.phoneSaved') : ''}
        </p>
      </div>
    </Card>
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
            <Avatar name={user.firstName} xl ring />
            <span className={styles.name}>{user.firstName}</span>
          </div>
          {/* Stat strip (mood board), real fields only. The phone has its own card below. */}
          <dl className={styles.strip}>
            <div>
              <dt>{t('users.role')}</dt>
              <dd>
                <Badge tone="dark">{t(`users.roles.${user.role}`)}</Badge>
              </dd>
            </div>
            <div>
              <dt>{t('login.email')}</dt>
              <dd className={styles.email}>{user.email}</dd>
            </div>
          </dl>
        </Card>

        <PhoneCard />

        {user.role === 'member' && <RankingCard />}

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
