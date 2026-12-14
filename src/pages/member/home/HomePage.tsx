import { useTranslation } from 'react-i18next';
import { Bell, House } from 'lucide-react';
import { Page } from '../../../components/ui/Page';
import { LinkButton } from '../../../components/ui/ui';
import { useAuth } from '../../../lib/auth';
import { useUnreadCount } from '../../../lib/notifications';

/** Display only, from the device clock: 05-11 morning, 12-16 afternoon, else evening. */
export function greetingKey(hour: number): 'morning' | 'afternoon' | 'evening' {
  if (hour >= 5 && hour < 12) return 'morning';
  if (hour >= 12 && hour < 17) return 'afternoon';
  return 'evening';
}

/** Member Home: the landing page for every member, including those Community is closed to. */
export function HomePage() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const unread = useUnreadCount();
  if (!user) return null;
  return (
    <Page
      icon={House}
      title={t(`home.greeting.${greetingKey(new Date().getHours())}`, { name: user.firstName })}
      actions={
        <LinkButton
          to="/member/notifications"
          icon={Bell}
          compact
          aria-label={unread ? t('home.bellUnread', { count: unread }) : t('home.bell')}
        >
          {unread ? `${t('home.bell')} (${unread > 99 ? '99+' : unread})` : t('home.bell')}
        </LinkButton>
      }
    >
      {null}
    </Page>
  );
}
