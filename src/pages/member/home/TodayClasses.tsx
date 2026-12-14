import { useTranslation } from 'react-i18next';
import { Badge } from '../../../components/ui/ui';
import type { Tone } from '../../../components/ui/ui';
import { formatSlot } from '../../../lib/dates';
import type { ClassStatus, DemoClass } from './demoData';
import styles from './Home.module.css';

const TONE: Record<ClassStatus, Tone> = { booked: 'success', open: 'neutral', full: 'warning' };

/** Demo class list. Rows are plain text: there is no booking API, so nothing here can be tapped. */
export function TodayClasses({ classes }: { classes: DemoClass[] }) {
  const { t, i18n } = useTranslation();
  return (
    <section aria-labelledby="today-title" className={styles.section}>
      <h2 id="today-title" className={styles.heading}>
        {t('home.today.title')}
      </h2>
      {classes.length === 0 ? (
        <p className={styles.note}>{t('home.today.empty')}</p>
      ) : (
        <ul className={styles.classes}>
          {classes.map((c) => (
            <li key={c.id} className={styles.classRow}>
              <span className={`${styles.classTime} ${styles.figure}`}>
                {formatSlot(c.time, i18n.language)}
              </span>
              <span className={styles.classText}>
                <span className={styles.className}>{c.name}</span>
                <span className={styles.classMeta}>
                  {[
                    c.trainer,
                    c.room,
                    c.spotsLeft > 0 && t('home.today.spots', { count: c.spotsLeft }),
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </span>
              </span>
              <Badge tone={TONE[c.status]}>{t(`home.today.status.${c.status}`)}</Badge>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
