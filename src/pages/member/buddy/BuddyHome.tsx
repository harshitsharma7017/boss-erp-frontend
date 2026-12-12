import { useState } from 'react';
import { useLocation } from 'react-router';
import { useTranslation } from 'react-i18next';
import { useAuth } from '../../../lib/auth';
import { UserCog, UserPlus, UserX } from 'lucide-react';
import { Page } from '../../../components/ui/Page';
import { LinkButton } from '../../../components/ui/ui';
import { BuddyIntro } from './BuddyIntro';
import { BuddyTabs, type BuddyView } from './BuddyTabs';
import { EligibilityNotice } from './EligibilityNotice';
import { LoadError, Skeleton } from './QueryState';
import { TopMatchCard } from './TopMatchCard';
import { InvitesPage } from './InvitesPage';
import { MatchCelebration } from './MatchCelebration';
import { MatchesPage } from './MatchesPage';
import styles from './Cards.module.css';
import { useBuddyMe, useInvites, useMarkSeen, useMatches } from './buddyQueries';

/** M1/M3 entry: eligibility, intro, or the opted-in hub with its three tabs. */
export function BuddyHome({ view = 'discover' }: { view?: BuddyView }) {
  const { t } = useTranslation();
  const me = useBuddyMe();
  const data = me.data;
  const optedIn = !!data?.eligibility.ok && !!data.profile;
  const invites = useInvites(optedIn);
  const matches = useMatches(optedIn);
  const seen = useMarkSeen();
  const { user } = useAuth();
  const notice = (useLocation().state as { notice?: string } | null)?.notice;
  const [dismissed, setDismissed] = useState<string[]>([]);
  const celebrating = matches.data?.matches.find((m) => m.celebrate && !dismissed.includes(m.id));
  return (
    <Page
      icon={UserPlus}
      title={t('buddy.title')}
      subtitle={t('buddy.subtitle')}
      actions={
        optedIn && (
          <>
            <LinkButton to="/member/buddy/blocked" size="sm" icon={UserX} compact>
              {t('blocks.manage')}
            </LinkButton>
            <LinkButton to="/member/buddy/profile" size="sm" icon={UserCog} compact>
              {t('buddy.form.titleEdit')}
            </LinkButton>
          </>
        )
      }
    >
      {notice && (
        <p role="status" className={styles.msg}>
          {notice}
        </p>
      )}
      {me.isPending && <Skeleton />}
      {me.isError && <LoadError onRetry={() => void me.refetch()} />}
      {data && !data.eligibility.ok && data.eligibility.reason && (
        <EligibilityNotice reason={data.eligibility.reason} />
      )}
      {data?.eligibility.ok && !data.profile && <BuddyIntro />}
      {optedIn && (
        <>
          <BuddyTabs view={view} invites={invites.data?.received.length ?? 0} />
          <div role="tabpanel" id="buddy-panel" aria-labelledby={`buddy-tab-${view}`}>
            {view === 'discover' && <TopMatchCard />}
            {view === 'invites' && <InvitesPage />}
            {view === 'matches' && <MatchesPage />}
          </div>
        </>
      )}
      <MatchCelebration
        open={!!celebrating}
        myName={user?.firstName ?? ''}
        partnerName={celebrating?.partner.firstName ?? ''}
        onClose={() => {
          if (!celebrating) return;
          setDismissed((d) => [...d, celebrating.id]);
          seen.mutate(celebrating.id);
        }}
      />
    </Page>
  );
}
