import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import { Bell } from 'lucide-react';
import styles from './Home.module.css';

/** "Monday, 14 December" in Asia/Kolkata, in the app language. */
function dateLine(now: Date, lang: string): string {
  const parts = new Intl.DateTimeFormat(lang, {
    timeZone: 'Asia/Kolkata',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).formatToParts(now);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  return `${get('weekday')}, ${get('day')} ${get('month')}`;
}

/** Plain header: date line, greeting and a round bell with a dot when something is unread. */
export function HomeHeader({ name, unread }: { name: string; unread: number }) {
  const { t, i18n } = useTranslation();
  return (
    <header className={styles.top}>
      <div>
        <p className={styles.date}>{dateLine(new Date(), i18n.language)}</p>
        <h1 className={styles.hey}>{t('home.hey', { name })}</h1>
      </div>
      <Link
        to="/member/notifications"
        className={styles.bell}
        aria-label={unread ? t('home.bellUnread', { count: unread }) : t('home.bell')}
      >
        <Bell size={20} aria-hidden="true" />
        {unread > 0 && <span className={styles.bellDot} aria-hidden="true" />}
      </Link>
    </header>
  );
}
