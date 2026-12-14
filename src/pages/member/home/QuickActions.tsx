import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import {
  CalendarCheck,
  CalendarHeart,
  CircleCheck,
  ImagePlus,
  ScanLine,
  UserPlus,
  type LucideIcon,
} from 'lucide-react';
import { useOnline } from '../../../lib/useOnline';
import styles from './Home.module.css';

function Tile({ to, icon: Icon, label }: { to: string; icon: LucideIcon; label: string }) {
  return (
    <li>
      <Link to={to} className={styles.tile}>
        <span className={styles.tileIcon}>
          <Icon size={20} aria-hidden="true" />
        </span>
        {label}
      </Link>
    </li>
  );
}

/** Every tile opens a real screen. New post only for members Community is open to. */
export function QuickActions({
  checkedInToday,
  canPost,
}: {
  checkedInToday: boolean;
  canPost: boolean;
}) {
  const { t } = useTranslation();
  const online = useOnline();
  return (
    <section aria-labelledby="quick-title" className={styles.section}>
      <h2 id="quick-title" className={styles.heading}>
        {t('home.quickActions')}
      </h2>
      <ul className={styles.tiles}>
        {online ? (
          <Tile
            to="/member/check-in"
            icon={checkedInToday ? CircleCheck : ScanLine}
            label={checkedInToday ? t('home.tiles.checkedIn') : t('home.tiles.checkIn')}
          />
        ) : (
          <li>
            <span className={styles.tile} aria-disabled="true" aria-label={t('home.tiles.offline')}>
              <span className={styles.tileIcon}>
                <ScanLine size={20} aria-hidden="true" />
              </span>
              {t('home.tiles.checkIn')}
            </span>
          </li>
        )}
        <Tile to="/member/buddy" icon={UserPlus} label={t('home.tiles.findPartner')} />
        <Tile to="/member/book" icon={CalendarCheck} label={t('home.tiles.bookTogether')} />
        <Tile to="/member/events" icon={CalendarHeart} label={t('home.tiles.events')} />
        {canPost && <Tile to="/member/feed/new" icon={ImagePlus} label={t('home.tiles.newPost')} />}
      </ul>
    </section>
  );
}
