import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { Sheet } from '../../../components/Sheet';
import { Button } from '../../../components/ui/ui';
import styles from './Diet.module.css';

/** One-time consent (version diet-ai-v1) before the first photo goes to the estimate service. */
export function ConsentSheet({
  open,
  busy,
  error,
  onAgree,
  onClose,
}: {
  open: boolean;
  busy: boolean;
  error: string | null;
  onAgree: () => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  return (
    <Sheet open={open} onClose={onClose} title={t('diet.consent.title')}>
      <div className={styles.stack}>
        <p className={styles.consentBody}>{t('diet.consent.body')}</p>
        <Link to="/member/buddy/privacy" className={styles.link}>
          {t('diet.consent.privacyLink')}
        </Link>
        {error && (
          <p role="alert" className={styles.error}>
            {error}
          </p>
        )}
        <Button variant="primary" disabled={busy} onClick={onAgree}>
          {t('diet.consent.agree')}
        </Button>
        <Button disabled={busy} onClick={onClose}>
          {t('diet.consent.notNow')}
        </Button>
      </div>
    </Sheet>
  );
}
