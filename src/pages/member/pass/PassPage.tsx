import { useTranslation } from 'react-i18next';
import { ScanLine } from 'lucide-react';
import { Page } from '../../../components/ui/Page';
import { Card, LinkButton } from '../../../components/ui/ui';
import { useAuth } from '../../../lib/auth';
import { formatDate } from '../../../lib/dates';
import { PreviewCode } from '../../../preview/ui/PreviewCode';
import { PreviewNotice } from '../../../preview/ui/PreviewNotice';
import { useMyMembership } from '../membership/membershipQueries';
import { PASS_SEED } from './demoData';
import styles from './Pass.module.css';

/** The member's entry pass: a rotating sample code under their real membership line. The desk cannot scan it yet. */
export default function PassPage() {
  const { t, i18n } = useTranslation('preview');
  const { t: tMain } = useTranslation();
  const { user } = useAuth();
  const mine = useMyMembership();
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
        <PreviewNotice />
        <Card as="section" className={styles.card} aria-labelledby="pass-name">
          <h2 id="pass-name" className={styles.name}>
            {user?.firstName}
          </h2>
          <p className={styles.membership}>{line ?? '\u00a0'}</p>
          <PreviewCode seed={PASS_SEED} size={240} />
          <p className={styles.tip}>{t('pass.tip')}</p>
        </Card>
        <p className={styles.note}>{t('pass.sample')}</p>
        <LinkButton to="/member/check-in" icon={ScanLine} className={styles.back}>
          {t('pass.toCheckIn')}
        </LinkButton>
      </div>
    </Page>
  );
}
