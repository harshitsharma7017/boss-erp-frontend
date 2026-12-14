import { useTranslation } from 'react-i18next';
import { todayIst } from '../../../lib/dates';
import styles from './Home.module.css';

/** Today in Asia/Kolkata, in the app language: "14 Dec" and "Monday" (sentence case, two lines). */
function dateParts(now: Date, lang: string): { date: string; weekday: string } {
  const parts = new Intl.DateTimeFormat(lang, {
    timeZone: 'Asia/Kolkata',
    weekday: 'long',
    day: 'numeric',
    month: 'short',
  }).formatToParts(now);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? '';
  return { date: `${get('day')} ${get('month')}`, weekday: get('weekday') };
}

/** Clean header: the greeting fills the height on the left, today's date and weekday on the right. */
export function HomeHeader({ name }: { name: string }) {
  const { t, i18n } = useTranslation();
  const now = new Date();
  const { date, weekday } = dateParts(now, i18n.language);
  return (
    <header className={styles.top}>
      <h1 className={styles.hey}>
        <span className={styles.heyText}>{t('home.hey', { name })}</span>
      </h1>
      <time className={styles.when} dateTime={todayIst(now)}>
        <span className={styles.whenDate}>{date}</span>
        <span className={styles.whenDay}>{weekday}</span>
      </time>
    </header>
  );
}
