import { useTranslation } from 'react-i18next';
import { UserPlus } from 'lucide-react';
import { Page } from '../../../components/ui/Page';
import { LinkButton, Card } from '../../../components/ui/ui';
import { BuddyIntro } from './BuddyIntro';
import { EligibilityNotice } from './EligibilityNotice';
import { LoadError, Skeleton } from './QueryState';
import { useBuddyMe } from './buddyQueries';
import styles from './Buddy.module.css';

/** M1/M3 entry: eligibility, intro, or the opted-in hub. */
export function BuddyHome() {
  const { t } = useTranslation();
  const me = useBuddyMe();
  const data = me.data;
  return (
    <Page icon={UserPlus} title={t('buddy.title')} subtitle={t('buddy.subtitle')}>
      {me.isPending && <Skeleton />}
      {me.isError && <LoadError onRetry={() => void me.refetch()} />}
      {data && !data.eligibility.ok && data.eligibility.reason && (
        <EligibilityNotice reason={data.eligibility.reason} />
      )}
      {data?.eligibility.ok && !data.profile && <BuddyIntro />}
      {data?.eligibility.ok && data.profile && (
        <Card pad>
          <div className={styles.actions}>
            <LinkButton to="/member/buddy/profile">{t('buddy.form.titleEdit')}</LinkButton>
          </div>
        </Card>
      )}
    </Page>
  );
}
