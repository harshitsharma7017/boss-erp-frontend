import { useTranslation } from 'react-i18next';
import { Award, CalendarClock, HeartHandshake, Star, UserX, type LucideIcon } from 'lucide-react';
import { formatDate } from '../../../lib/dates';
import { useAuth } from '../../../lib/auth';
import { badgeName } from '../../../preview/data/badges';
import { SampleTag } from '../../../preview/ui/SampleTag';
import styles from '../Notifications.module.css';
import { useSampleAlerts } from './sampleQueries';
import type { SampleAlertKind } from './demoData';

const ICONS: Record<SampleAlertKind, LucideIcon> = {
  missed: HeartHandshake,
  badge: Award,
  level: Star,
  absentMember: UserX,
  shift: CalendarClock,
};

/**
 * Collapsed "Coming soon: sample alerts" under the real list. The items are not buttons, not unread and
 * not marked read: they only show what these alerts will look like.
 */
export default function SampleAlerts() {
  const { t, i18n } = useTranslation('preview');
  const { user } = useAuth();
  const role = user?.role === 'trainer' ? 'trainer' : 'member';
  const items = useSampleAlerts(role, user?.firstName ?? '').data;
  if (!items) return null;
  const lang = i18n.language;
  const text = (a: (typeof items)[number]) => {
    switch (a.kind) {
      case 'badge':
        return t('alerts.badge', { name: badgeName(t, 'protein') });
      case 'level':
        return t('alerts.level', { level: 7 });
      case 'shift':
        return t('alerts.shift', { day: formatDate(a.date!, lang) });
      case 'absentMember':
        return t('alerts.absentMember', {
          name: a.name,
          days: a.days,
          date: formatDate(a.date!, lang),
        });
      default:
        return t('alerts.missed', { name: a.name, days: a.days });
    }
  };
  return (
    <details className={styles.sample}>
      <summary className={styles.sampleSummary}>{t('alerts.summary')}</summary>
      <div className={styles.sampleBody}>
        <SampleTag />
        <ul className={styles.sampleList}>
          {items.map((a) => {
            const Icon = ICONS[a.kind];
            return (
              <li key={a.id} className={styles.sampleItem}>
                <span className={styles.icon}>
                  <Icon size={16} aria-hidden="true" />
                </span>
                <span className={styles.text}>{text(a)}</span>
              </li>
            );
          })}
        </ul>
      </div>
    </details>
  );
}
