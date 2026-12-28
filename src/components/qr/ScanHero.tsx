import { QrCode } from 'lucide-react';
import styles from './ScanHero.module.css';

/**
 * The idle state of a scan screen (member Check in, trainer Scan): a gold scan frame over a title and
 * a one-line hint, so the screen says what to do before the camera opens.
 */
export function ScanHero({ id, title, hint }: { id: string; title: string; hint: string }) {
  return (
    <section className={styles.hero} aria-labelledby={id}>
      <span className={styles.frame} aria-hidden="true">
        <QrCode size={56} strokeWidth={1.5} />
      </span>
      <h2 id={id} className={styles.heroTitle}>
        {title}
      </h2>
      <p className={styles.heroHint}>{hint}</p>
    </section>
  );
}
