import { useState, type FormEvent } from 'react';
import { Navigate, useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Dumbbell } from 'lucide-react';
import { ApiError } from '../lib/api';
import { useAuth } from '../lib/auth';
import { homePathFor } from '../lib/home';
import { PasswordInput } from '../components/ui/PasswordInput';
import styles from './Login.module.css';

export function Login() {
  const { t } = useTranslation();
  const { user, mustChangePassword, login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (user) {
    return (
      <Navigate to={mustChangePassword ? '/change-password' : homePathFor(user.role)} replace />
    );
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const session = await login(email.trim(), password);
      void navigate(
        session.mustChangePassword ? '/change-password' : homePathFor(session.user.role),
        { replace: true },
      );
    } catch (err) {
      // One generic message for any credential problem; never say which part was wrong.
      if (err instanceof ApiError && err.status === 429) setError(t('login.tooMany'));
      else if (err instanceof ApiError && err.status === 401) setError(t('login.invalid'));
      else setError(t('common.retry'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className={styles.page}>
      <AuthBrand />
      <div className={styles.panel}>
        <h1>{t('login.title')}</h1>
        <form onSubmit={(e) => void onSubmit(e)} className={styles.form}>
          <label htmlFor="email">{t('login.email')}</label>
          <input
            id="email"
            className={styles.input}
            type="email"
            autoComplete="username"
            inputMode="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <label htmlFor="password">{t('login.password')}</label>
          <PasswordInput
            id="password"
            className={styles.input}
            fieldLabel={t('login.password')}
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <button type="submit" className={styles.button} disabled={busy}>
            {t('login.submit')}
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

/** Mood board splash: gold logo tile, the app name as a wordmark and the tagline, over the gym art. */
export function AuthBrand() {
  const { t } = useTranslation();
  return (
    <div className={styles.brand}>
      <span className={styles.logo}>
        <Dumbbell size={22} aria-hidden="true" />
      </span>
      <p className={styles.wordmark}>{t('app.name')}</p>
      <p className={styles.motto}>{t('login.motto')}</p>
    </div>
  );
}
