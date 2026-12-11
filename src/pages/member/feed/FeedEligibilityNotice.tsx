import { useTranslation } from 'react-i18next';
import { ShieldAlert } from 'lucide-react';
import type { FeedMe } from '@contract';
import { Card, EmptyState, LinkButton } from '../../../components/ui/ui';
import styles from './Feed.module.css';

/** Replaces Community when the API says the member cannot use it. The text comes from the reason. */
export function FeedEligibilityNotice({
  reason,
}: {
  reason: NonNullable<FeedMe['eligibility']['reason']>;
}) {
  const { t } = useTranslation();
  return (
    <Card>
      <EmptyState icon={ShieldAlert} title={t('feed.ineligible.title')}>
        {t(`feed.ineligible.${reason}`)}
      </EmptyState>
      <div className={styles.noticeLinks}>
        <LinkButton to="/member/buddy">{t('feed.ineligible.buddy')}</LinkButton>
        <LinkButton to="/member/profile">{t('feed.ineligible.profile')}</LinkButton>
      </div>
    </Card>
  );
}
