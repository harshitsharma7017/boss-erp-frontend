import { useState, type FormEvent } from 'react';
import { Navigate, useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';
import { passwordSchema } from '@contract';
import { ApiError } from '../lib/api';
import { useAuth } from '../lib/auth';
import { homePathFor } from '../lib/home';
import { Loading } from '../components/Loading';
import { AuthBrand } from './Login';
import { PasswordInput } from '../components/ui/PasswordInput';
import styles from './Login.module.css';

/** Shown before anything else when staff issued a temporary password. */
export function ChangePassword() {
  const { t } = useTranslation();
  const { user, mustChangePassword, loading, changePassword, logout } = useAuth();
  const navigate = useNavigate();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (loading) return <Loading />;
  if (!user) return <Navigate to="/login" replace />;
  if (!mustChangePassword) return <Navigate to={homePathFor(user.role)} replace />;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!passwordSchema.safeParse(next).success) return setError(t('changePassword.tooShort'));
    if (next !== confirm) return setError(t('changePassword.mismatch'));
    setBusy(true);
    setError(null);
    try {
      const session = await changePassword(current, next);
      void navigate(homePathFor(session.user.role), { replace: true });
    } catch (err) {
      // 400 carries a specific, safe message from the API (wrong current, same as old, ...).
      setError(err instanceof ApiError && err.status === 400 ? err.message : t('common.retry'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className={styles.page}>
      <AuthBrand />
      <div className={styles.panel}>
        <h1>{t('changePassword.title')}</h1>
        <p className={styles.intro}>{t('changePassword.intro')}</p>
        <form onSubmit={(e) => void onSubmit(e)} className={styles.form}>
          <label htmlFor="current">{t('changePassword.current')}</label>
          <PasswordInput
            id="current"
            className={styles.input}
            fieldLabel={t('changePassword.current')}
            autoComplete="current-password"
            required
            value={current}
            onChange={(e) => setCurrent(e.target.value)}
          />
          <label htmlFor="new">{t('changePassword.new')}</label>
          <PasswordInput
            id="new"
            className={styles.input}
            fieldLabel={t('changePassword.new')}
            autoComplete="new-password"
            required
            value={next}
            onChange={(e) => setNext(e.target.value)}
          />
          <label htmlFor="confirm">{t('changePassword.confirm')}</label>
          <PasswordInput
            id="confirm"
            className={styles.input}
            fieldLabel={t('changePassword.confirm')}
            autoComplete="new-password"
            required
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
          />
          <button type="submit" className={styles.button} disabled={busy}>
            {t('changePassword.submit')}
          </button>
          <button type="button" className={styles.link} onClick={() => void logout()}>
            {t('common.signOut')}
          </button>
        </form>
        {error && (
          <p role="alert" className={styles.error}>
            {error}
          </p>
        )}
      </div>
    </main>
  );
}
