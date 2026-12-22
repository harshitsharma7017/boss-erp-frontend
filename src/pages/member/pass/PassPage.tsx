import { useTranslation } from 'react-i18next';
import { ScanLine } from 'lucide-react';
import { Page } from '../../../components/ui/Page';
import { Card, LinkButton } from '../../../components/ui/ui';
import { useAuth } from '../../../lib/auth';
import { ApiError } from '../../../lib/apiError';
import { formatDate } from '../../../lib/dates';
import { useMyMembership } from '../membership/membershipQueries';
import { useMyPass } from './passQueries';
import styles from './Pass.module.css';

/** The member's entry pass: a rotating code from the server under their membership line, for the desk to scan. */
export default function PassPage() {
  const { t, i18n } = useTranslation('preview');
  const { t: tMain } = useTranslation();
  const { user } = useAuth();
  const mine = useMyMembership();
  const pass = useMyPass();
  const disabled = pass.error instanceof ApiError && pass.error.status === 404;
  const { current, upcoming } = mine.data ?? {};
  // The same real line as the Profile header.
  const line = !mine.data
    ? null
    : current
      ? tMain('profile.membershipLine', { mode: current.plan.modeName, plan: current.plan.name })
      : upcoming
        ? tMain('profile.membershipUpcoming', {
            plan: upcoming.plan.name,
            date: formatDate(upcoming.startDate, i18n.language),
          })
        : tMain('profile.membershipNone');
  return (
    <Page title={t('pass.title')}>
      <div className={styles.page}>
        <Card as="section" className={styles.card} aria-labelledby="pass-name">
          <h2 id="pass-name" className={styles.name}>
            {user?.firstName}
          </h2>
          <p className={styles.membership}>{line ?? '\u00a0'}</p>
          {pass.data ? (
            <>
              <img
                className={styles.code}
                src={`data:image/svg+xml;utf8,${encodeURIComponent(pass.data.svg)}`}
                alt={t('pass.title')}
                width={240}
                height={240}
              />
              <p className={styles.tip}>{t('pass.tip')}</p>
            </>
          ) : disabled ? (
            <p className={styles.tip}>{t('pass.disabled')}</p>
          ) : pass.isError ? (
            <p role="alert">{t('common.loadError')}</p>
          ) : (
            <p className={styles.tip}>{t('common.loading')}</p>
          )}
        </Card>
        {pass.data && <p className={styles.note}>{t('pass.how')}</p>}
        <LinkButton to="/member/check-in" icon={ScanLine} className={styles.back}>
          {t('pass.toCheckIn')}
        </LinkButton>
      </div>
    </Page>
  );
}
