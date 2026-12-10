import { useState, type FormEvent } from 'react';
import { Navigate, useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';
import { otpCodeSchema, phoneSchema } from '@boss/shared';
import { useAuth } from '../lib/auth';
import { homePathFor } from '../lib/home';
import styles from './Login.module.css';

export function Login() {
  const { t } = useTranslation();
  const { user, requestCode, login } = useAuth();
  const navigate = useNavigate();
  const [digits, setDigits] = useState('');
  const [code, setCode] = useState('');
  const [step, setStep] = useState<'phone' | 'code'>('phone');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to={homePathFor(user.role)} replace />;

  const phone = `+91${digits}`;

  async function onSend(e: FormEvent) {
    e.preventDefault();
    if (!phoneSchema.safeParse(phone).success) return setError(t('login.invalidPhone'));
    setBusy(true);
    setError(null);
    try {
      await requestCode(phone);
      setStep('code');
    } catch {
      setError(t('common.retry'));
    } finally {
      setBusy(false);
    }
  }

  async function onVerify(e: FormEvent) {
    e.preventDefault();
    if (!otpCodeSchema.safeParse(code).success) return setError(t('login.invalidCode'));
    setBusy(true);
    setError(null);
    try {
      const signedIn = await login(phone, code);
      void navigate(homePathFor(signedIn.role), { replace: true });
    } catch {
      setError(t('login.invalidCode'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className={styles.page}>
      <h1>{t('login.title')}</h1>
      {step === 'phone' ? (
        <form onSubmit={(e) => void onSend(e)} className={styles.form}>
          <label htmlFor="phone">{t('login.phone')}</label>
          <div className={styles.phoneRow}>
            <span className={styles.prefix}>+91</span>
            <input
              id="phone"
              className={styles.input}
              inputMode="numeric"
              autoComplete="tel-national"
              maxLength={10}
              placeholder={t('login.phoneHint')}
              value={digits}
              onChange={(e) => setDigits(e.target.value.replace(/\D/g, ''))}
            />
          </div>
          <button type="submit" className={styles.button} disabled={busy}>
            {t('login.sendCode')}
          </button>
        </form>
      ) : (
        <form onSubmit={(e) => void onVerify(e)} className={styles.form}>
          <label htmlFor="code">{t('login.code')}</label>
          <input
            id="code"
            className={styles.input}
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
          />
          <button type="submit" className={styles.button} disabled={busy}>
            {t('login.verify')}
          </button>
        </form>
      )}
      {error && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}
    </main>
  );
}
