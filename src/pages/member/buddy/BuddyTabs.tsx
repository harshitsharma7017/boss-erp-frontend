import { useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';
import { Tabs } from '../../../components/ui/ui';

export type BuddyView = 'discover' | 'invites' | 'matches';

const PATH: Record<BuddyView, string> = {
  discover: '/member/buddy',
  invites: '/member/buddy/invites',
  matches: '/member/buddy/matches',
};

/** Discover / Invites / Matches. The Invites tab carries the number of invites waiting. */
export function BuddyTabs({ view, invites }: { view: BuddyView; invites: number }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  return (
    <Tabs
      label={t('buddy.sections')}
      idPrefix="buddy"
      value={view}
      onChange={(v) => void navigate(PATH[v])}
      items={[
        { id: 'discover', label: t('buddy.tabs.discover') },
        { id: 'invites', label: t('buddy.tabs.invites'), count: invites },
        { id: 'matches', label: t('buddy.tabs.matches') },
      ]}
    />
  );
}
