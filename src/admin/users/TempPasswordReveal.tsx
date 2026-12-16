import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '../../components/ui/ui';
import styles from './TempPasswordReveal.module.css';

/**
 * The one-time temporary password for a new or reset account. The password lives only in the
 * caller's state: shown once, gone on Done, navigation or reload. Render it with a `key` so a new
 * password resets the "Copied" label.
 */
export function TempPasswordReveal({
  email,
  password,
  onDone,
}: {
  email: string;
  password: string;
  onDone: () => void;
}) {
  const { t } = useTranslation();
  const [copied, setCopied] = useState(false);

  async function copy() {
    await navigator.clipboard.writeText(password);
    setCopied(true);
  }

  return (
    <section className={styles.reveal} role="status" aria-label={t('users.tempTitle')}>
      <h2>{t('users.tempTitle')}</h2>
      <p>{t('users.tempFor', { email })}</p>
      <code className={styles.code}>{password}</code>
      <p className={styles.note}>{t('users.tempNote')}</p>
      <div className={styles.row}>
        <Button variant="primary" onClick={() => void copy()}>
          {copied ? t('users.copied') : t('users.copy')}
        </Button>
        <Button onClick={onDone}>{t('users.done')}</Button>
      </div>
    </section>
  );
}
