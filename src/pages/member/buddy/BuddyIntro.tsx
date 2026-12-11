import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Button, Card } from '../../../components/ui/ui';
import styles from './Buddy.module.css';

/** M1: what is shared, the rules, and the explicit consent before the profile form. */
export function BuddyIntro() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [consent, setConsent] = useState(false);
  return (
    <Card pad>
      <div className={styles.stack}>
        <h2 className={styles.title}>{t('buddy.intro.title')}</h2>
        <p className={styles.lead}>{t('buddy.intro.lead')}</p>
        <section aria-labelledby="buddy-share">
          <h3 id="buddy-share">{t('buddy.intro.shareTitle')}</h3>
          <ul className={styles.list}>
            <li>{t('buddy.intro.share1')}</li>
            <li>{t('buddy.intro.share2')}</li>
            <li>{t('buddy.intro.share3')}</li>
          </ul>
        </section>
        <ul className={styles.list}>
          <li>{t('buddy.intro.womenOnly')}</li>
          <li>{t('buddy.intro.age')}</li>
          <li>{t('buddy.intro.safety')}</li>
        </ul>
        <label className={styles.check}>
          <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
          <span>
            {t('buddy.intro.consent')}{' '}
            <Link to="/member/buddy/privacy">{t('buddy.intro.privacy')}</Link>
          </span>
        </label>
        <div className={styles.actions}>
          <Button
            variant="primary"
            disabled={!consent}
            onClick={() => void navigate('/member/buddy/profile', { state: { consented: true } })}
          >
            {t('buddy.intro.cta')}
          </Button>
        </div>
      </div>
    </Card>
  );
}
